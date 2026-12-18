import { ListingStatus } from "@prisma/client";
import { prisma } from "../../../shared/prisma";
import ApiError from "../../errors/ApiError";
import httpStatus from "http-status";

const getAllDestinations = async (featuredOnly?: boolean) => {
  const destinations = await prisma.destination.findMany({
    where: featuredOnly ? { isFeatured: true } : {},
    orderBy: [{ isFeatured: "desc" }, { name: "asc" }],
    include: {
      _count: {
        select: {
          listings: {
            where: { status: ListingStatus.ACTIVE },
          },
        },
      },
    },
  });

  return destinations.map((d) => ({
    ...d,
    activeToursCount: d._count.listings,
  }));
};

const getDestinationBySlug = async (slug: string) => {
  const destination = await prisma.destination.findUnique({
    where: { slug },
    include: {
      listings: {
        where: { status: ListingStatus.ACTIVE },
        orderBy: { createdAt: "desc" },
        include: {
          guide: {
            select: {
              id: true,
              name: true,
              photo: true,
              guideVerificationStatus: true,
            },
          },
          reviews: {
            select: { rating: true },
          },
        },
      },
    },
  });

  if (!destination) {
    throw new ApiError(httpStatus.NOT_FOUND, "Destination not found!");
  }

  const listings = destination.listings.map((l) => {
    const sum = l.reviews.reduce((acc, r) => acc + r.rating, 0);
    const averageRating =
      l.reviews.length > 0 ? Number((sum / l.reviews.length).toFixed(1)) : 0;
    return {
      ...l,
      averageRating,
      totalReviews: l.reviews.length,
    };
  });

  return {
    ...destination,
    listings,
    activeToursCount: listings.length,
  };
};

const createDestination = async (payload: {
  name: string;
  slug: string;
  country: string;
  description: string;
  coverImage: string;
  latitude: number;
  longitude: number;
  isFeatured?: boolean;
}) => {
  return prisma.destination.create({ data: payload });
};

export const DestinationService = {
  getAllDestinations,
  getDestinationBySlug,
  createDestination,
};
