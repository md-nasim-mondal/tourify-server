import express, { Request, Response } from "express";
import httpStatus from "http-status";
import { UserRole } from "@prisma/client";
import catchAsync from "../../../shared/catchAsync";
import sendResponse from "../../../shared/sendResponse";
import auth from "../../middlewares/auth";
import { prisma } from "../../../shared/prisma";
import ApiError from "../../errors/ApiError";

const router = express.Router();

router.get(
  "/",
  auth(UserRole.TOURIST, UserRole.GUIDE, UserRole.ADMIN, UserRole.SUPER_ADMIN),
  catchAsync(async (req: Request & { user?: any }, res: Response) => {
    const items = await prisma.wishlistItem.findMany({
      where: { userId: req.user.id },
      orderBy: { createdAt: "desc" },
      include: {
        listing: {
          include: {
            guide: {
              select: {
                id: true,
                name: true,
                photo: true,
                guideVerificationStatus: true,
              },
            },
            reviews: { select: { rating: true } },
          },
        },
      },
    });

    const data = items.map((item) => {
      const reviews = item.listing.reviews;
      const avg =
        reviews.length > 0
          ? Number(
              (
                reviews.reduce((s, r) => s + r.rating, 0) / reviews.length
              ).toFixed(1)
            )
          : 0;
      return {
        ...item,
        listing: {
          ...item.listing,
          averageRating: avg,
          totalReviews: reviews.length,
        },
      };
    });

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Wishlist fetched successfully!",
      data,
    });
  })
);

router.post(
  "/:listingId/toggle",
  auth(UserRole.TOURIST, UserRole.GUIDE, UserRole.ADMIN, UserRole.SUPER_ADMIN),
  catchAsync(async (req: Request & { user?: any }, res: Response) => {
    const listingId = req.params.listingId as string;
    const listing = await prisma.listing.findUnique({
      where: { id: listingId },
      select: { id: true },
    });
    if (!listing) {
      throw new ApiError(httpStatus.NOT_FOUND, "Listing not found!");
    }

    const existing = await prisma.wishlistItem.findUnique({
      where: { userId_listingId: { userId: req.user.id, listingId } },
    });

    if (existing) {
      await prisma.wishlistItem.delete({ where: { id: existing.id } });
      sendResponse(res, {
        statusCode: httpStatus.OK,
        success: true,
        message: "Removed from wishlist",
        data: { saved: false, listingId },
      });
      return;
    }

    await prisma.wishlistItem.create({
      data: { userId: req.user.id, listingId },
    });

    sendResponse(res, {
      statusCode: httpStatus.CREATED,
      success: true,
      message: "Saved to wishlist",
      data: { saved: true, listingId },
    });
  })
);

export const WishlistRoutes = router;
