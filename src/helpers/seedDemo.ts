import {
  BookingStatus,
  GuideVerificationStatus,
  ListingStatus,
  PaymentStatus,
  UserRole,
  UserStatus,
} from "@prisma/client";
import * as bcrypt from "bcryptjs";
import envVars from "../config/env";
import { prisma } from "../shared/prisma";

export const seedDemoMarketplace = async () => {
  const existingDestinations = await prisma.destination.count();
  if (existingDestinations > 0) {
    console.info("Demo marketplace data already seeded.");
    return;
  }

  const passwordHash = await bcrypt.hash("DemoPass123!", 10);

  // 1. Seed Verified Guides & Demo Travelers
  const [kenji, sofia, tariq, elena, sam] = await Promise.all([
    prisma.user.upsert({
      where: { email: "kenji.demo@tourify.local" },
      update: {},
      create: {
        email: "kenji.demo@tourify.local",
        password: passwordHash,
        name: "Kenji Takahashi",
        role: UserRole.GUIDE,
        status: UserStatus.ACTIVE,
        isVerified: true,
        guideVerificationStatus: GuideVerificationStatus.VERIFIED,
        verifiedAt: new Date(),
        address: "Kyoto, Japan",
        bio: "Architectural historian and tea practitioner leading small-group walks through Higashiyama and Nishiki Market.",
        photo:
          "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&auto=format&fit=crop",
        expertise: ["History", "Food", "Cultural"],
        languagesSpoken: ["English", "Japanese"],
        dailyRate: 140,
      },
    }),
    prisma.user.upsert({
      where: { email: "sofia.demo@tourify.local" },
      update: {},
      create: {
        email: "sofia.demo@tourify.local",
        password: passwordHash,
        name: "Sofia Almeida",
        role: UserRole.GUIDE,
        status: UserStatus.ACTIVE,
        isVerified: true,
        guideVerificationStatus: GuideVerificationStatus.VERIFIED,
        verifiedAt: new Date(),
        address: "Lisbon, Portugal",
        bio: "Culinary storyteller & street photographer sharing Alfama's hidden tascas, azulejo workshops, and Atlantic viewpoints.",
        photo:
          "https://images.unsplash.com/photo-1494790108755-2616b612b786?w=400&auto=format&fit=crop",
        expertise: ["Food", "Photography", "Art"],
        languagesSpoken: ["English", "Spanish", "French"],
        dailyRate: 120,
      },
    }),
    prisma.user.upsert({
      where: { email: "tariq.demo@tourify.local" },
      update: {},
      create: {
        email: "tariq.demo@tourify.local",
        password: passwordHash,
        name: "Tariq Demir",
        role: UserRole.GUIDE,
        status: UserStatus.ACTIVE,
        isVerified: true,
        guideVerificationStatus: GuideVerificationStatus.VERIFIED,
        verifiedAt: new Date(),
        address: "Istanbul, Turkey",
        bio: "Licensed Bosphorus & Bazaar guide specializing in Ottoman spice routes, ferry crossings, and artisan workshops.",
        photo:
          "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=400&auto=format&fit=crop",
        expertise: ["History", "Food", "Cultural"],
        languagesSpoken: ["English", "Arabic"],
        dailyRate: 110,
      },
    }),
    prisma.user.upsert({
      where: { email: "elena.demo@tourify.local" },
      update: {},
      create: {
        email: "elena.demo@tourify.local",
        password: passwordHash,
        name: "Elena Vance",
        role: UserRole.TOURIST,
        status: UserStatus.ACTIVE,
        isVerified: true,
        address: "London, UK",
      },
    }),
    prisma.user.upsert({
      where: { email: "sam.demo@tourify.local" },
      update: {},
      create: {
        email: "sam.demo@tourify.local",
        password: passwordHash,
        name: "Sam Patel",
        role: UserRole.TOURIST,
        status: UserStatus.ACTIVE,
        isVerified: true,
        address: "Toronto, Canada",
      },
    }),
  ]);

  // 2. Seed Destinations with real coordinates
  const destSpecs = [
    {
      name: "Kyoto",
      slug: "kyoto",
      country: "Japan",
      description:
        "Wooden machiya lanes, temple gardens, and centuries-old culinary craft in Japan's cultural capital.",
      coverImage:
        "https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?w=1200&auto=format&fit=crop",
      latitude: 35.0116,
      longitude: 135.7681,
      isFeatured: true,
    },
    {
      name: "Lisbon",
      slug: "lisbon",
      country: "Portugal",
      description:
        "Sunlit limestone hills, Atlantic tramways, and neighborhood tascas overlooking the Tagus.",
      coverImage:
        "https://images.unsplash.com/photo-1585208798174-6cedd86e019a?w=1200&auto=format&fit=crop",
      latitude: 38.7223,
      longitude: -9.1393,
      isFeatured: true,
    },
    {
      name: "Istanbul",
      slug: "istanbul",
      country: "Turkey",
      description:
        "Two continents linked by ferry wakes, spice bazaars, Byzantine domes, and neighborhood tea houses.",
      coverImage:
        "https://images.unsplash.com/photo-1524231757912-21f4fe3a7200?w=1200&auto=format&fit=crop",
      latitude: 41.0082,
      longitude: 28.9784,
      isFeatured: true,
    },
    {
      name: "Marrakech",
      slug: "marrakech",
      country: "Morocco",
      description:
        "Terracotta riads, Atlas foothills, and labyrinthine souks alive with craftspeople.",
      coverImage:
        "https://images.unsplash.com/photo-1597212618440-806262de4f6b?w=1200&auto=format&fit=crop",
      latitude: 31.6295,
      longitude: -7.9811,
      isFeatured: true,
    },
    {
      name: "Oaxaca",
      slug: "oaxaca",
      country: "Mexico",
      description:
        "Zapotec ruins, heirloom corn markets, natural-dye weavers, and mountain mezcal palenques.",
      coverImage:
        "https://images.unsplash.com/photo-1518638150340-f706e86654de?w=1200&auto=format&fit=crop",
      latitude: 17.0732,
      longitude: -96.7266,
      isFeatured: true,
    },
    {
      name: "Chiang Mai",
      slug: "chiang-mai",
      country: "Thailand",
      description:
        "Misty northern temples, Lanna night markets, and ethical mountain forest trails.",
      coverImage:
        "https://images.unsplash.com/photo-1528181304800-259b08848526?w=1200&auto=format&fit=crop",
      latitude: 18.7883,
      longitude: 98.9853,
      isFeatured: true,
    },
  ];

  const destinations: Record<string, string> = {};
  for (const d of destSpecs) {
    const created = await prisma.destination.create({ data: d });
    destinations[d.slug] = created.id;
  }

  // 3. Seed Published Listings with Real Coordinates
  const tourSpecs = [
    {
      title: "Dawn Walk Through Higashiyama & Private Temple Tea",
      description:
        "Beat the midday crowds with a 7:00 AM architectural walk through Ninenzaka and Yasaka Pagoda, concluding with a private matcha tasting in a 19th-century machiya.",
      location: "Kyoto, Japan",
      latitude: 34.9986,
      longitude: 135.7809,
      price: 85,
      duration: "3 hours",
      maxGroupSize: 6,
      category: "Cultural",
      categories: ["Cultural", "History"],
      languages: ["English", "Japanese"],
      highlights: [
        "Early-morning quiet access to historic stone lanes",
        "Private seasonal wagashi & ceremonial matcha",
        "Architectural context on timber joinery",
      ],
      included: ["Matcha & traditional sweets", "Local historian guide"],
      excluded: ["Hotel pickup", "Temple interior admission ($4)"],
      meetingPoint: "Yasaka Shrine West Gate (stone steps), Kyoto",
      images: [
        "https://images.unsplash.com/photo-1545569341-9eb8b30979d9?w=1200&auto=format&fit=crop",
        "https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?w=1200&auto=format&fit=crop",
      ],
      guideId: kenji.id,
      destinationId: destinations["kyoto"] ?? null,
      status: ListingStatus.ACTIVE,
    },
    {
      title: "Nishiki Market & Pontocho Alley Culinary Crawl",
      description:
        "Taste Kyoto's seasonal pantry across five family-run stalls in Nishiki Market, followed by an evening walk through lantern-lit Pontocho.",
      location: "Kyoto, Japan",
      latitude: 35.005,
      longitude: 135.7649,
      price: 95,
      duration: "3.5 hours",
      maxGroupSize: 8,
      category: "Food",
      categories: ["Food", "Cultural"],
      languages: ["English", "Japanese"],
      highlights: [
        "6 curated tastings from yuba to roasted green tea",
        "Meet 3rd-generation market artisans",
      ],
      included: ["All 6 food & tea tastings", "Neighborhood dining map"],
      excluded: ["Extra alcoholic beverages"],
      meetingPoint: "Daimaru Kyoto North Entrance (Takakura St)",
      images: [
        "https://images.unsplash.com/photo-1528360983277-13d401cdc186?w=1200&auto=format&fit=crop",
      ],
      guideId: kenji.id,
      destinationId: destinations["kyoto"] ?? null,
      status: ListingStatus.ACTIVE,
    },
    {
      title: "Alfama Golden-Hour Photography & Tasca Tasting",
      description:
        "Capture Lisbon's pastel rooftops and vintage trams in warm afternoon light, pausing at two neighborhood tascas for petiscos and regional wine.",
      location: "Lisbon, Portugal",
      latitude: 38.7117,
      longitude: -9.1303,
      price: 78,
      duration: "3 hours",
      maxGroupSize: 6,
      category: "Photography",
      categories: ["Photography", "Food", "Art"],
      languages: ["English", "Spanish"],
      highlights: [
        "Composition tips for steep alleys & tile facades",
        "2 local tasca stops included",
      ],
      included: ["2 petiscos & drink stops", "Photography coaching"],
      excluded: ["Camera gear"],
      meetingPoint: "Miradouro de Santa Luzia Pergola, Alfama",
      images: [
        "https://images.unsplash.com/photo-1555881400-74d7acaacd8b?w=1200&auto=format&fit=crop",
      ],
      guideId: sofia.id,
      destinationId: destinations["lisbon"] ?? null,
      status: ListingStatus.ACTIVE,
    },
    {
      title: "Lisbon Azulejo Tile Heritage & Artisan Studio Visit",
      description:
        "Trace five centuries of Portuguese ceramic storytelling from riverside squares to a working family tile workshop in Bairro Alto.",
      location: "Lisbon, Portugal",
      latitude: 38.7139,
      longitude: -9.1462,
      price: 68,
      duration: "2.5 hours",
      maxGroupSize: 8,
      category: "Art",
      categories: ["Art", "History"],
      languages: ["English", "French"],
      highlights: [
        "Behind-the-scenes visit to a working ceramic studio",
        "Hand-painted tile souvenir included",
      ],
      included: ["Studio entry", "1 hand-painted coaster tile"],
      excluded: ["Lunch"],
      meetingPoint: "Praca Luis de Camoes Statue, Lisbon",
      images: [
        "https://images.unsplash.com/photo-1585208798174-6cedd86e019a?w=1200&auto=format&fit=crop",
      ],
      guideId: sofia.id,
      destinationId: destinations["lisbon"] ?? null,
      status: ListingStatus.ACTIVE,
    },
    {
      title: "Two Continents Food & Ferry Walk: Karakoy to Kadikoy",
      description:
        "Start with Turkish coffee on the European side, board a public Bosphorus commuter ferry, and explore Kadikoy's vibrant Asian-side produce market.",
      location: "Istanbul, Turkey",
      latitude: 41.0226,
      longitude: 28.9756,
      price: 72,
      duration: "4 hours",
      maxGroupSize: 8,
      category: "Food",
      categories: ["Food", "Cultural", "Adventure"],
      languages: ["English", "Arabic"],
      highlights: [
        "Public Bosphorus ferry crossing at golden hour",
        "7 authentic bites including simit, pide, and baklava",
      ],
      included: ["Ferry tickets", "7 food & tea tastings"],
      excluded: ["Gratuities"],
      meetingPoint: "Karakoy Ferry Terminal Main Entrance",
      images: [
        "https://images.unsplash.com/photo-1524231757912-21f4fe3a7200?w=1200&auto=format&fit=crop",
      ],
      guideId: tariq.id,
      destinationId: destinations["istanbul"] ?? null,
      status: ListingStatus.ACTIVE,
    },
    {
      title: "Hidden Rooftops & Spice Routes of the Grand Bazaar",
      description:
        "Step beyond the main tourist corridors into 16th-century merchant hans, copper workshops, and quiet tea courtyards.",
      location: "Istanbul, Turkey",
      latitude: 41.0107,
      longitude: 28.9681,
      price: 65,
      duration: "3 hours",
      maxGroupSize: 8,
      category: "History",
      categories: ["History", "Shopping"],
      languages: ["English", "Arabic"],
      highlights: [
        "Access to historic caravanserai courtyards",
        "Ethical craft & spice buying tips",
      ],
      included: ["Licensed historian guide", "Turkish tea break"],
      excluded: ["Personal shopping"],
      meetingPoint: "Nuruosmaniye Gate (Gate 1), Grand Bazaar",
      images: [
        "https://images.unsplash.com/photo-1541432901042-2d8bd64b4a9b?w=1200&auto=format&fit=crop",
      ],
      guideId: tariq.id,
      destinationId: destinations["istanbul"] ?? null,
      status: ListingStatus.ACTIVE,
    },
  ];

  const createdListings = [];
  for (const t of tourSpecs) {
    createdListings.push(await prisma.listing.create({ data: t }));
  }

  // 4. Seed Completed Bookings + Paid Payments + Verified Reviews
  const reviewSamples = [
    {
      touristId: elena.id,
      listingId: createdListings[0]!.id,
      rating: 5,
      comment:
        "Kenji knew the exact alleyways that stay completely quiet at 7 AM. The private tea stop made the morning unforgettable.",
    },
    {
      touristId: sam.id,
      listingId: createdListings[0]!.id,
      rating: 5,
      comment:
        "Thoughtful pacing, zero tourist traps, and deep architectural detail. Worth every dollar.",
    },
    {
      touristId: elena.id,
      listingId: createdListings[2]!.id,
      rating: 5,
      comment:
        "Sofia showed us viewpoints we never would have found on Google Maps and the tasca food was phenomenal.",
    },
    {
      touristId: sam.id,
      listingId: createdListings[4]!.id,
      rating: 4.8,
      comment:
        "Crossing to Kadikoy with Tariq felt like exploring the city with an old friend. Bring an appetite!",
    },
  ];

  for (const [i, sample] of reviewSamples.entries()) {
    const listing = createdListings.find((l) => l.id === sample.listingId)!;
    const booking = await prisma.booking.create({
      data: {
        touristId: sample.touristId,
        listingId: sample.listingId,
        date: new Date(Date.now() - (i + 3) * 86400000),
        groupSize: 2,
        totalPrice: listing.price * 2,
        status: BookingStatus.COMPLETED,
      },
    });
    await prisma.payment.create({
      data: {
        bookingId: booking.id,
        transactionId: `DEMO-TXN-${i + 1}`,
        amount: listing.price * 2,
        status: PaymentStatus.PAID,
      },
    });
    await prisma.review.create({
      data: {
        touristId: sample.touristId,
        listingId: sample.listingId,
        bookingId: booking.id,
        rating: sample.rating,
        comment: sample.comment,
      },
    });
  }

  console.info("Demo marketplace seeded successfully!");
};

if (require.main === module) {
  if (envVars.NODE_ENV === "production") {
    console.error("Refusing to run demo seed in production.");
    process.exit(1);
  }
  seedDemoMarketplace()
    .then(() => prisma.$disconnect())
    .catch(async (err) => {
      console.error(err);
      await prisma.$disconnect();
      process.exit(1);
    });
}
