import { Prisma, UserRole } from "@prisma/client";
import httpStatus from "http-status";
import { IAuthUser } from "../../interfaces/common";
import { paginationHelper } from "../../../helpers/paginationHelper";
import { prisma } from "../../../shared/prisma";
import ApiError from "../../errors/ApiError";
import {
    listingSearchableFields,
    listingCategories,
    listingLanguages,
} from "./listing.constants";
import { fileUploader } from "../../../helpers/fileUploader";

// ... existing code (simplified for brevity, ensuring existing functions work) ...
// NOTE: For brevity, I am relying on the existing file content structure.
// Since replace_file_content failed before on large chunks, I will target the header and the end of file separately if needed or try a robust method.
// Actually, overwrite is safer here if I had the full content, but I only saw up to 598 lines, might be close to full.
// I will just perform smaller targeted edits.

// 1. Fix Imports
// 2. Add function at bottom

// ... (logic handled in separate Replace calls below for safety)

// 1. Create Listing
const createListing = async (req: any, user: IAuthUser) => {
  const files = req.files as Express.Multer.File[];
  const imagePaths: string[] = [];

  if (!user) {
    throw new ApiError(httpStatus.FORBIDDEN, "Please signIn first!");
  }

  // Validate category
  let categoriesArray: string[] = [];
  if (req.body.category) {
    categoriesArray = Array.isArray(req.body.category)
      ? req.body.category
      : String(req.body.category)
          .split(",")
          .map((c) => c.trim())
          .filter(Boolean);

    const invalidCategories = categoriesArray.filter(
      (cat: string) => !listingCategories.includes(cat)
    );

    if (invalidCategories.length > 0) {
      throw new ApiError(
        httpStatus.BAD_REQUEST,
        `Invalid category(s): ${invalidCategories.join(", ")}`
      );
    }
    req.body.category = categoriesArray.join(", ");
  }

  // Ensure duration is string
  if (req.body.duration) {
    req.body.duration = String(req.body.duration);
  }

  // Handle 'language' vs 'languages' mismatch
  if (req.body.language) {
      req.body.languages = req.body.language;
  }

  // Validate languages
  if (req.body.languages) {
    const languagesArray = Array.isArray(req.body.languages)
      ? req.body.languages
      : [req.body.languages];

    const invalidLanguages = languagesArray.filter(
      (lang: string) => !listingLanguages.includes(lang)
    );

    if (invalidLanguages.length > 0) {
      throw new ApiError(
        httpStatus.BAD_REQUEST,
        `Invalid language(s): ${invalidLanguages.join(", ")}`
      );
    }
  }

  // Upload images
  if (files && files.length > 0) {
    for (const file of files) {
      const uploaded = await fileUploader.uploadToCloudinary(file);
      if (uploaded?.secure_url) {
        imagePaths.push(uploaded.secure_url);
      }
    }
  }

  const result = await prisma.listing.create({
    data: {
      title: req.body.title,
      description: req.body.description,
      location: req.body.location,
      latitude: req.body.latitude ? Number(req.body.latitude) : null, // NEW
      longitude: req.body.longitude ? Number(req.body.longitude) : null, // NEW
      price: Number(req.body.price),
      duration: req.body.duration,
      maxGroupSize: req.body.maxGroupSize
        ? Number(req.body.maxGroupSize)
        : null,
      category: req.body.category,
      categories: categoriesArray,
      languages: req.body.languages
        ? Array.isArray(req.body.languages)
          ? req.body.languages
          : [req.body.languages]
        : [],
      meetingPoint: req.body.meetingPoint,
      images: imagePaths,
      guideId: user.id,
    },
    include: {
      guide: {
        select: {
          id: true,
          name: true,
          email: true,
          photo: true,
          bio: true,
          languagesSpoken: true,
          expertise: true,
        },
      },
    },
  });

  return result;
};

// 2. Get All Listings (Public + Filter + Search)
const getAllListings = async (params: any, options: any) => {
  const { page, limit, skip } = paginationHelper.calculatePagination(options);
  const {
    searchTerm,
    minPrice,
    maxPrice,
    category,
    language,
    location,
    includeBlocked,
    page: _page,
    limit: _limit,
    sortBy: _sortBy,
    sortOrder: _sortOrder,
    ...filterData
  } = params;

  const andConditions: Prisma.ListingWhereInput[] = [];

  if (includeBlocked !== "true") {
    andConditions.push({ status: "ACTIVE" });
  }

  // Search Logic
  if (searchTerm) {
    andConditions.push({
      OR: listingSearchableFields.map((field) => ({
        [field]: { contains: searchTerm, mode: "insensitive" },
      })),
    });
  }

  // Price Range Logic
  if (minPrice) {
    andConditions.push({ price: { gte: Number(minPrice) } });
  }
  if (maxPrice) {
    andConditions.push({ price: { lte: Number(maxPrice) } });
  }

  // Category Filter (matches normalized categories array OR legacy comma string)
  if (category) {
    andConditions.push({
      OR: [
        { categories: { has: category } },
        { category: { contains: category, mode: "insensitive" } },
      ],
    });
  }

  // Location Filter (case-insensitive partial match)
  if (location) {
    andConditions.push({
      location: { contains: String(location), mode: "insensitive" },
    });
  }

  // Language Filter
  if (language) {
    andConditions.push({ languages: { has: language } });
  }

  // Exact Match Filters (e.g., guideId)
  if (Object.keys(filterData).length > 0) {
    andConditions.push({
      AND: Object.keys(filterData).map((key) => ({
        [key]: { equals: (filterData as any)[key] },
      })),
    });
  }

  const whereConditions: Prisma.ListingWhereInput =
    andConditions.length > 0 ? { AND: andConditions } : {};

  const result = await prisma.listing.findMany({
    where: whereConditions,
    skip,
    take: limit,
    orderBy: options.sortBy
      ? { [options.sortBy]: options.sortOrder }
      : { createdAt: "desc" },
    include: {
      guide: {
        select: {
          id: true,
          name: true,
          email: true,
          photo: true,
          bio: true,
          languagesSpoken: true,
          expertise: true,
        },
      },
      reviews: {
        select: {
          rating: true,
          comment: true,
          createdAt: true,
        },
      },
      _count: {
        select: {
          reviews: true,
          bookings: true,
        },
      },
    },
  });

  // Calculate average rating for each listing
  const listingsWithRating = result.map((listing) => {
    const totalRating = listing.reviews.reduce(
      (sum, review) => sum + review.rating,
      0
    );
    const averageRating =
      listing.reviews.length > 0
        ? (totalRating / listing.reviews.length).toFixed(1)
        : "0.0";

    return {
      ...listing,
      averageRating: parseFloat(averageRating),
      totalReviews: listing.reviews.length,
    };
  });

  const total = await prisma.listing.count({ where: whereConditions });

  return {
    meta: { page, limit, total },
    data: listingsWithRating,
    filters: {
      categories: listingCategories,
      languages: listingLanguages,
    },
  };
};

const getMyCreateListings = async (
  params: any,
  options: any,
  user: IAuthUser
) => {
  const { page, limit, skip } = paginationHelper.calculatePagination(options);
  const {
    searchTerm,
    minPrice,
    maxPrice,
    category,
    language,
    location,
    includeBlocked,
    page: _page,
    limit: _limit,
    sortBy: _sortBy,
    sortOrder: _sortOrder,
    ...filterData
  } = params;

  const andConditions: Prisma.ListingWhereInput[] = [];

  if (includeBlocked !== "true") {
    andConditions.push({ status: "ACTIVE" });
  }

  // Search Logic
  if (searchTerm) {
    andConditions.push({
      OR: listingSearchableFields.map((field) => ({
        [field]: { contains: searchTerm, mode: "insensitive" },
      })),
    });
  }

  // Price Range Logic
  if (minPrice) {
    andConditions.push({ price: { gte: Number(minPrice) } });
  }
  if (maxPrice) {
    andConditions.push({ price: { lte: Number(maxPrice) } });
  }

  // Category Filter (matches normalized categories array OR legacy comma string)
  if (category) {
    andConditions.push({
      OR: [
        { categories: { has: category } },
        { category: { contains: category, mode: "insensitive" } },
      ],
    });
  }

  // Location Filter (case-insensitive partial match)
  if (location) {
    andConditions.push({
      location: { contains: String(location), mode: "insensitive" },
    });
  }

  // Language Filter
  if (language) {
    andConditions.push({ languages: { has: language } });
  }

  // Exact Match Filters (e.g., guideId)
  if (Object.keys(filterData).length > 0) {
    andConditions.push({
      AND: Object.keys(filterData).map((key) => ({
        [key]: { equals: (filterData as any)[key] },
      })),
    });
  }

  // Filter by guideId (current user's ID)
  if (user?.id) {
    andConditions.push({ guideId: user.id });
  }

  const whereConditions: Prisma.ListingWhereInput =
    andConditions.length > 0 ? { AND: andConditions } : {};

  const result = await prisma.listing.findMany({
    where: whereConditions,
    skip,
    take: limit,
    orderBy: options.sortBy
      ? { [options.sortBy]: options.sortOrder }
      : { createdAt: "desc" },
    include: {
      guide: {
        select: {
          id: true,
          name: true,
          email: true,
          photo: true,
          bio: true,
          languagesSpoken: true,
          expertise: true,
        },
      },
      reviews: {
        select: {
          rating: true,
          comment: true,
          createdAt: true,
        },
      },
      _count: {
        select: {
          reviews: true,
          bookings: true,
        },
      },
    },
  });

  // Calculate average rating for each listing
  const listingsWithRating = result.map((listing) => {
    const totalRating = listing.reviews.reduce(
      (sum, review) => sum + review.rating,
      0
    );
    const averageRating =
      listing.reviews.length > 0
        ? (totalRating / listing.reviews.length).toFixed(1)
        : "0.0";

    return {
      ...listing,
      averageRating: parseFloat(averageRating),
      totalReviews: listing.reviews.length,
    };
  });

  const total = await prisma.listing.count({ where: whereConditions });

  return {
    meta: { page, limit, total },
    data: listingsWithRating,
    filters: {
      categories: listingCategories,
      languages: listingLanguages,
    },
  };
};

// 3. Get Single Listing
const getSingleListing = async (id: string) => {
  const result = await prisma.listing.findUniqueOrThrow({
    where: { id },
    include: {
      guide: {
        select: {
          id: true,
          name: true,
          email: true,
          photo: true,
          bio: true,
          contactNo: true,
          languagesSpoken: true,
          expertise: true,
          guideVerificationStatus: true,
          _count: {
            select: {
              listings: true,
            },
          },
        },
      },
      reviews: {
        include: {
          tourist: {
            select: {
              name: true,
              photo: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
      },
      _count: {
        select: {
          reviews: true,
          bookings: true,
        },
      },
    },
  });

  // Calculate average rating & guide's received reviews count
  const totalRating = result.reviews.reduce(
    (sum, review) => sum + review.rating,
    0
  );
  const averageRating =
    result.reviews.length > 0
      ? (totalRating / result.reviews.length).toFixed(1)
      : "0.0";

  const guideReviewsCount = await prisma.review.count({
    where: { listing: { guideId: result.guideId } },
  });

  return {
    ...result,
    guide: {
      ...result.guide,
      _count: {
        ...result.guide._count,
        reviews: guideReviewsCount,
      },
    },
    averageRating: parseFloat(averageRating),
    totalReviews: result.reviews.length,
  };
};

// 4. Update Listing (Only Owner Guide)
const updateListing = async (id: string, req: any, user: IAuthUser) => {
  const listing = await prisma.listing.findUniqueOrThrow({ where: { id } });

  if (!user) {
    throw new ApiError(httpStatus.FORBIDDEN, "Please signIn first!");
  }

  // Ownership Check (Allow owner Guide or Admin/Super Admin)
  if (
    user.role !== UserRole.ADMIN &&
    user.role !== UserRole.SUPER_ADMIN &&
    listing.guideId !== user.id
  ) {
    throw new ApiError(
      httpStatus.FORBIDDEN,
      "You can only update your own listing!"
    );
  }

  const files = req.files as Express.Multer.File[];
  const imagePaths: string[] = [];

  // Handle Images (Merge keptImages + New Uploads)
  let finalImages: string[] = [];

  // 1. Add kept images (if any)
  if (req.body.keptImages) {
    if (Array.isArray(req.body.keptImages)) {
      finalImages = [...req.body.keptImages];
    } else {
      finalImages = [req.body.keptImages];
    }
  }

  // 2. Add new uploads
  if (files && files.length > 0) {
    for (const file of files) {
      const uploaded = await fileUploader.uploadToCloudinary(file);
      if (uploaded?.secure_url) {
        finalImages.push(uploaded.secure_url);
      }
    }
  }

  // Only update images if there's a change (either new files or keptImages explicitly sent)
  // If keptImages is undefined (not sent), we might assume no change to images, 
  // BUT the form logic sends keptImages as hidden inputs.
  // So if keptImages is empty and no files, it means user removed all images or had none.
  if (req.body.keptImages !== undefined || (files && files.length > 0)) {
     req.body.images = finalImages;
  }
  
  // Clean up auxiliary field
  delete req.body.keptImages;

  // Validate and Normalize category
  if (req.body.category) {
    const categoriesArray = Array.isArray(req.body.category)
      ? req.body.category
      : [req.body.category]; // Ensure it's an array for validation

    const invalidCategories = categoriesArray.filter(
      (cat: string) => !listingCategories.includes(cat)
    );

    if (invalidCategories.length > 0) {
      throw new ApiError(
        httpStatus.BAD_REQUEST,
        `Invalid category(s): ${invalidCategories.join(", ")}`
      );
    }
    
    // Join array to string for DB storage (since DB category is String)
    req.body.category = categoriesArray.join(", "); 
  }

  // Handle 'language' vs 'languages' mismatch
  if (req.body.language) {
      req.body.languages = req.body.language;
      delete req.body.language;
  }

  // Validate and Normalize languages
  if (req.body.languages) {
    const languagesArray = Array.isArray(req.body.languages)
      ? req.body.languages
      : [req.body.languages];

    const invalidLanguages = languagesArray.filter(
      (lang: string) => !listingLanguages.includes(lang)
    );

    if (invalidLanguages.length > 0) {
      throw new ApiError(
        httpStatus.BAD_REQUEST,
        `Invalid language(s): ${invalidLanguages.join(", ")}`
      );
    }
    req.body.languages = languagesArray; // Pass as array (DB is String[])
  }

  // Convert price to number if provided
  if (req.body.price) {
    req.body.price = Number(req.body.price);
  }

  // Convert duration to string if provided (DB is String)
  if (req.body.duration) {
    req.body.duration = String(req.body.duration);
  }

  // Convert maxGroupSize to number if provided
  if (req.body.maxGroupSize) {
    req.body.maxGroupSize = Number(req.body.maxGroupSize);
  }

  // Convert latitude and longitude to number if provided
  if (req.body.latitude) {
    req.body.latitude = Number(req.body.latitude);
  }
  if (req.body.longitude) {
    req.body.longitude = Number(req.body.longitude);
  }

  const allowedUpdate: Prisma.ListingUpdateInput = {};
  if (req.body.title !== undefined) allowedUpdate.title = req.body.title;
  if (req.body.description !== undefined) allowedUpdate.description = req.body.description;
  if (req.body.location !== undefined) allowedUpdate.location = req.body.location;
  if (req.body.latitude !== undefined) allowedUpdate.latitude = req.body.latitude;
  if (req.body.longitude !== undefined) allowedUpdate.longitude = req.body.longitude;
  if (req.body.price !== undefined) allowedUpdate.price = req.body.price;
  if (req.body.duration !== undefined) allowedUpdate.duration = req.body.duration;
  if (req.body.maxGroupSize !== undefined) allowedUpdate.maxGroupSize = req.body.maxGroupSize;
  if (req.body.category !== undefined) allowedUpdate.category = req.body.category;
  if (req.body.languages !== undefined) allowedUpdate.languages = req.body.languages;
  if (req.body.meetingPoint !== undefined) allowedUpdate.meetingPoint = req.body.meetingPoint;
  if (req.body.images !== undefined) allowedUpdate.images = req.body.images;

  const result = await prisma.listing.update({
    where: { id },
    data: allowedUpdate,
    include: {
      guide: {
        select: {
          id: true,
          name: true,
          email: true,
          photo: true,
        },
      },
    },
  });

  return result;
};

// 5. Delete Listing (Owner Guide OR Admin)
const deleteListing = async (id: string, user: IAuthUser) => {
  const listing = await prisma.listing.findUniqueOrThrow({ where: { id } });

  if (!user) {
    throw new ApiError(httpStatus.FORBIDDEN, "Please signIn first!");
  }

  // Ownership Check (Allow if User is Admin OR if User is the Guide who owns it)
  if (
    user.role !== UserRole.ADMIN &&
    user.role !== UserRole.SUPER_ADMIN &&
    listing.guideId !== user.id
  ) {
    throw new ApiError(
      httpStatus.FORBIDDEN,
      "You are not authorized to delete this listing!"
    );
  }

  const result = await prisma.listing.delete({
    where: { id },
  });

  return result;
};

// 6. Get Categories
const getCategories = async () => {
  return listingCategories;
};

// 7. Get Languages
const getLanguages = async () => {
  return listingLanguages;
};

// 8. Get Map Data (Active listings with real coordinates)
const getMapData = async (_params: any) => {
  const whereConditions: Prisma.ListingWhereInput = {
    status: "ACTIVE",
    latitude: { not: null },
    longitude: { not: null },
  };

  const result = await prisma.listing.findMany({
    where: whereConditions,
    select: {
      id: true,
      title: true,
      location: true,
      latitude: true,
      longitude: true,
      images: true, // For map markers/popups
      price: true, // For map markers/popups
      guide: {
        select: {
          id: true,
          name: true,
          photo: true,
        },
      },
    },
  });

  return result;
};

const updateListingStatus = async (
  id: string,
  status: any, // Will be Prisma.ListingStatus after generation
  user: IAuthUser
) => {
  const listing = await prisma.listing.findUniqueOrThrow({ where: { id } });

  // Authorization checking: Guides cannot unblock admin-blocked listings
  if (user && user.role === UserRole.GUIDE) {
    if (listing.guideId !== user.id) {
      throw new ApiError(httpStatus.FORBIDDEN, "You can only update your own listings!");
    }
    if (listing.status === "BLOCKED" && status === "ACTIVE") {
      throw new ApiError(
        httpStatus.FORBIDDEN,
        "Only administrators can reactivate a blocked listing!"
      );
    }
  }

  // @ts-ignore
  const result = await prisma.listing.update({
    where: { id },
    data: { status },
  });

  return result;
};

export const ListingService = {
  createListing,
  getAllListings,
  getSingleListing,
  updateListing,
  deleteListing,
  getCategories,
  getLanguages,
  getMapData,
  getMyCreateListings,
  updateListingStatus,
};
