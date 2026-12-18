import { ListingStatus } from "@prisma/client";
import OpenAI from "openai";
import { z } from "zod";
import envVars from "../../../config/env";
import { prisma } from "../../../shared/prisma";

export interface TripPlanInput {
  destination: string;
  days: number;
  budget: number;
  travelersCount: number;
  interests?: string[];
}

export interface GroundedTourItem {
  listingId: string;
  title: string;
  location: string;
  pricePerPerson: number;
  estimatedGroupTotal: number;
  duration: string | null;
  category: string | null;
  image: string | null;
  guideName: string;
}

export interface ItineraryDay {
  day: number;
  theme: string;
  morning: string;
  afternoon: string;
  evening: string;
  recommendedTour: GroundedTourItem | null;
}

export interface TripPlanResult {
  destination: string;
  days: number;
  travelersCount: number;
  budget: number;
  estimatedTourSpend: number;
  source: "ai" | "deterministic-fallback";
  isAiGenerated: boolean;
  itinerary: ItineraryDay[];
  availableMatchingTours: GroundedTourItem[];
}

const aiDaySchema = z.object({
  day: z.number().int().min(1),
  theme: z.string(),
  morning: z.string(),
  afternoon: z.string(),
  evening: z.string(),
  listingId: z.string().nullable().optional(),
});

const aiResponseSchema = z.object({
  itinerary: z.array(aiDaySchema).min(1),
});

const buildDeterministicFallback = (
  input: TripPlanInput,
  tours: GroundedTourItem[]
): TripPlanResult => {
  const itinerary: ItineraryDay[] = [];
  let estimatedTourSpend = 0;

  for (let d = 1; d <= input.days; d++) {
    const candidate = tours[(d - 1) % Math.max(1, tours.length)] || null;
    const tourForDay =
      candidate && d <= tours.length && estimatedTourSpend + candidate.estimatedGroupTotal <= input.budget
        ? candidate
        : null;

    if (tourForDay) {
      estimatedTourSpend += tourForDay.estimatedGroupTotal;
    }

    itinerary.push({
      day: d,
      theme: tourForDay
        ? `${tourForDay.category || "Local"} Immersion in ${input.destination}`
        : `Independent Neighborhood Discovery — Day ${d}`,
      morning: tourForDay
        ? `Meet your local guide for "${tourForDay.title}" ($${tourForDay.pricePerPerson}/person).`
        : `Explore historic cafés and morning markets in ${input.destination}.`,
      afternoon: `Walk nearby cultural landmarks, artisan workshops, and scenic viewpoints.`,
      evening: `Dine at a neighborhood restaurant featuring regional specialties.`,
      recommendedTour: tourForDay,
    });
  }

  return {
    destination: input.destination,
    days: input.days,
    travelersCount: input.travelersCount,
    budget: input.budget,
    estimatedTourSpend: Number(estimatedTourSpend.toFixed(2)),
    source: "deterministic-fallback",
    isAiGenerated: false,
    itinerary,
    availableMatchingTours: tours,
  };
};

const planTrip = async (input: TripPlanInput): Promise<TripPlanResult> => {
  // 1. Ground strictly in real ACTIVE Tourify listings from PostgreSQL
  const maxPricePerPerson = Math.max(1, input.budget / Math.max(1, input.travelersCount));

  const dbListings = await prisma.listing.findMany({
    where: {
      status: ListingStatus.ACTIVE,
      location: { contains: input.destination, mode: "insensitive" },
      price: { lte: maxPricePerPerson },
      maxGroupSize: { gte: input.travelersCount },
    },
    take: 12,
    orderBy: { price: "asc" },
    include: {
      guide: { select: { name: true } },
    },
  });

  const groundedTours: GroundedTourItem[] = dbListings.map((l) => ({
    listingId: l.id,
    title: l.title,
    location: l.location,
    pricePerPerson: l.price,
    estimatedGroupTotal: Number((l.price * input.travelersCount).toFixed(2)),
    duration: l.duration,
    category: l.category,
    image: l.images[0] || null,
    guideName: l.guide.name,
  }));

  const tourMap = new Map(groundedTours.map((t) => [t.listingId, t]));

  // 2. If no AI key or in test mode, use deterministic non-AI fallback
  if (!envVars.OPEN_ROUTER_API_KEY || envVars.NODE_ENV === "test") {
    return buildDeterministicFallback(input, groundedTours);
  }

  try {
    const client = new OpenAI({
      baseURL: "https://openrouter.ai/api/v1",
      apiKey: envVars.OPEN_ROUTER_API_KEY,
    });

    const completion = await client.chat.completions.create({
      model: "openai/gpt-4o-mini",
      response_format: { type: "json_object" },
      max_tokens: 900,
      temperature: 0.4,
      messages: [
        {
          role: "system",
          content:
            "You are a travel itinerary planner for Tourify. Return ONLY valid JSON with key 'itinerary' (array of {day, theme, morning, afternoon, evening, listingId}). Only use listingId values from the provided real listings list, or null. Never invent prices, tours, or reviews.",
        },
        {
          role: "user",
          content: JSON.stringify({
            destination: input.destination,
            days: input.days,
            budgetUSD: input.budget,
            travelersCount: input.travelersCount,
            interests: input.interests || [],
            realAvailableTours: groundedTours.map((t) => ({
              listingId: t.listingId,
              title: t.title,
              category: t.category,
              pricePerPerson: t.pricePerPerson,
              duration: t.duration,
            })),
          }),
        },
      ],
    });

    const rawContent = completion.choices[0]?.message?.content;
    if (!rawContent) {
      return buildDeterministicFallback(input, groundedTours);
    }

    const parsed = aiResponseSchema.safeParse(JSON.parse(rawContent));
    if (!parsed.success) {
      return buildDeterministicFallback(input, groundedTours);
    }

    // 3. Strictly validate every recommended listingId against real DB tours
    let estimatedTourSpend = 0;
    const itinerary: ItineraryDay[] = parsed.data.itinerary
      .slice(0, input.days)
      .map((d) => {
        const verifiedTour =
          d.listingId && tourMap.has(d.listingId)
            ? tourMap.get(d.listingId)!
            : null;
        if (verifiedTour) {
          estimatedTourSpend += verifiedTour.estimatedGroupTotal;
        }
        return {
          day: d.day,
          theme: d.theme,
          morning: d.morning,
          afternoon: d.afternoon,
          evening: d.evening,
          recommendedTour: verifiedTour,
        };
      });

    return {
      destination: input.destination,
      days: input.days,
      travelersCount: input.travelersCount,
      budget: input.budget,
      estimatedTourSpend: Number(estimatedTourSpend.toFixed(2)),
      source: "ai",
      isAiGenerated: true,
      itinerary,
      availableMatchingTours: groundedTours,
    };
  } catch {
    return buildDeterministicFallback(input, groundedTours);
  }
};

export const AiService = {
  planTrip,
};
