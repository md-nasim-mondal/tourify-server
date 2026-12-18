import { BookingStatus, ListingStatus, PaymentStatus, Prisma, UserRole } from "@prisma/client";
import httpStatus from "http-status";
import { IAuthUser } from "../../interfaces/common";
import { prisma } from "../../../shared/prisma";
import ApiError from "../../errors/ApiError";
import { paginationHelper } from "../../../helpers/paginationHelper";
import emailSender from "../../utils/emailSender";

const HOLD_TTL_MS = 15 * 60 * 1000; // 15 minutes

/**
 * Releases expired PENDING booking holds so their reserved capacity becomes available again.
 */
const releaseExpiredHolds = async (
  tx: Prisma.TransactionClient | typeof prisma = prisma
) => {
  const result = await tx.booking.updateMany({
    where: {
      status: BookingStatus.PENDING,
      holdExpiresAt: { lt: new Date() },
      OR: [
        { payment: { is: null } },
        { payment: { status: { not: PaymentStatus.PAID } } },
      ],
    },
    data: {
      status: BookingStatus.EXPIRED,
    },
  });
  return result.count;
};

// 1. Create Booking (Atomic transaction + row-level lock on listing)
const createBooking = async (
  payload: { listingId: string; date: string; groupSize?: number },
  user: IAuthUser
) => {
  if (!user?.id) {
    throw new ApiError(httpStatus.UNAUTHORIZED, "User not found or authorized!");
  }

  const groupSize = Number(payload.groupSize ?? 1);
  if (!Number.isInteger(groupSize) || groupSize < 1) {
    throw new ApiError(
      httpStatus.BAD_REQUEST,
      "Group size must be a positive integer!"
    );
  }

  const bookingDate = new Date(payload.date);
  if (isNaN(bookingDate.getTime())) {
    throw new ApiError(httpStatus.BAD_REQUEST, "Invalid booking date!");
  }

  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  if (bookingDate < todayStart) {
    throw new ApiError(
      httpStatus.BAD_REQUEST,
      "Booking date cannot be in the past!"
    );
  }

  const startOfDay = new Date(bookingDate);
  startOfDay.setHours(0, 0, 0, 0);
  const endOfDay = new Date(bookingDate);
  endOfDay.setHours(23, 59, 59, 999);

  const createdBooking = await prisma.$transaction(
    async (tx) => {
      // Serialize concurrent capacity checks for the same listing
      await tx.$executeRaw`SELECT id FROM listings WHERE id = ${payload.listingId} FOR UPDATE`;

      const listing = await tx.listing.findUnique({
        where: { id: payload.listingId },
        include: { guide: { select: { id: true, name: true, email: true } } },
      });

      if (!listing) {
        throw new ApiError(httpStatus.NOT_FOUND, "Listing not found!");
      }
      if (listing.status !== ListingStatus.ACTIVE) {
        throw new ApiError(
          httpStatus.BAD_REQUEST,
          "This tour is currently unavailable for booking!"
        );
      }
      if (!listing.maxGroupSize) {
        throw new ApiError(
          httpStatus.BAD_REQUEST,
          "Listing does not have a maximum group size defined!"
        );
      }
      if (listing.guideId === user.id) {
        throw new ApiError(
          httpStatus.BAD_REQUEST,
          "You cannot book your own listing!"
        );
      }
      if (groupSize > listing.maxGroupSize) {
        throw new ApiError(
          httpStatus.BAD_REQUEST,
          `Group size cannot exceed maximum of ${listing.maxGroupSize} people!`
        );
      }

      // Check if guide explicitly blocked this date in Availability
      const blockedSlot = await tx.availability.findFirst({
        where: {
          guideId: listing.guideId,
          date: { gte: startOfDay, lte: endOfDay },
          isAvailable: false,
        },
        select: { id: true },
      });
      if (blockedSlot) {
        throw new ApiError(
          httpStatus.CONFLICT,
          "The guide is unavailable on this date!"
        );
      }

      // Release stale holds before calculating remaining spots
      await releaseExpiredHolds(tx);

      const activeBookings = await tx.booking.findMany({
        where: {
          listingId: payload.listingId,
          date: { gte: startOfDay, lte: endOfDay },
          status: {
            in: [
              BookingStatus.PENDING,
              BookingStatus.CONFIRMED,
              BookingStatus.COMPLETED,
            ],
          },
        },
        select: { groupSize: true },
      });

      const alreadyBooked = activeBookings.reduce(
        (sum, b) => sum + (b.groupSize || 1),
        0
      );
      const remaining = listing.maxGroupSize - alreadyBooked;

      if (groupSize > remaining) {
        throw new ApiError(
          httpStatus.CONFLICT,
          `Not enough capacity for ${groupSize} people on this date. Available spots: ${Math.max(
            0,
            remaining
          )}!`
        );
      }

      const totalPrice = Number((listing.price * groupSize).toFixed(2));
      const holdExpiresAt = new Date(Date.now() + HOLD_TTL_MS);

      return tx.booking.create({
        data: {
          listingId: payload.listingId,
          touristId: user.id,
          groupSize,
          date: bookingDate,
          status: BookingStatus.PENDING,
          totalPrice,
          holdExpiresAt,
        },
        include: {
          listing: {
            include: {
              guide: {
                select: { name: true, email: true, contactNo: true },
              },
            },
          },
          tourist: {
            select: { name: true, email: true },
          },
        },
      });
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted }
  );

  // Best-effort email notification to guide
  if (createdBooking.listing.guide?.email) {
    emailSender(
      createdBooking.listing.guide.email,
      `<p>Hi ${createdBooking.listing.guide.name}, you received a new booking request for <strong>${createdBooking.listing.title}</strong> (${groupSize} guests on ${bookingDate.toDateString()}).</p>`,
      "Tourify - New Booking Request"
    ).catch(() => {});
  }

  return createdBooking;
};

// 2. Get All Bookings (Filtered by Role)
const getAllBookings = async (options: any, user: IAuthUser) => {
  if (!user?.id) {
    throw new ApiError(httpStatus.UNAUTHORIZED, "User not found or authorized!");
  }

  await releaseExpiredHolds();

  const { page, limit, skip } = paginationHelper.calculatePagination(options);
  const andConditions: any[] = [];

  if (user.role === UserRole.TOURIST) {
    andConditions.push({ touristId: user.id });
  } else if (user.role === UserRole.GUIDE) {
    andConditions.push({ listing: { guideId: user.id } });
  }

  const whereConditions =
    andConditions.length > 0 ? { AND: andConditions } : {};

  const result = await prisma.booking.findMany({
    where: whereConditions,
    skip,
    take: limit,
    orderBy: options.sortBy
      ? { [options.sortBy]: options.sortOrder }
      : { createdAt: "desc" },
    include: {
      listing: {
        select: {
          id: true,
          title: true,
          price: true,
          images: true,
          guide: { select: { name: true, email: true } },
        },
      },
      tourist: {
        select: { name: true, email: true, contactNo: true, photo: true },
      },
      payment: true,
      review: { select: { id: true } },
    },
  });

  const total = await prisma.booking.count({ where: whereConditions });

  return {
    meta: { page, limit, total },
    data: result.map((b: any) => ({ ...b, alreadyReviewed: !!b.review })),
  };
};

// 3. Get Single Booking (With Authorization Check)
const getSingleBooking = async (id: string, user: IAuthUser) => {
  if (!user?.id) {
    throw new ApiError(httpStatus.UNAUTHORIZED, "User not found or authorized!");
  }

  const result = await prisma.booking.findUniqueOrThrow({
    where: { id },
    include: {
      listing: true,
      tourist: {
        select: { id: true, name: true, email: true, photo: true, contactNo: true },
      },
      payment: true,
    },
  });

  const isTourist = result.touristId === user.id;
  const isGuide = result.listing.guideId === user.id;
  const isAdmin =
    user.role === UserRole.ADMIN || user.role === UserRole.SUPER_ADMIN;

  if (!isTourist && !isGuide && !isAdmin) {
    throw new ApiError(
      httpStatus.FORBIDDEN,
      "You are not authorized to view this booking!"
    );
  }

  return result;
};

// 4. Update Booking Status (Accept/Decline/Cancel/Complete)
const updateBookingStatus = async (
  id: string,
  status: BookingStatus,
  user: IAuthUser,
  reason?: string
) => {
  if (!user?.id) {
    throw new ApiError(httpStatus.UNAUTHORIZED, "User not found or authorized!");
  }

  const updated = await prisma.$transaction(async (tx) => {
    const booking = await tx.booking.findUniqueOrThrow({
      where: { id },
      include: {
        listing: true,
        payment: true,
        tourist: { select: { name: true, email: true } },
      },
    });

    if (
      booking.status === BookingStatus.COMPLETED ||
      booking.status === BookingStatus.EXPIRED
    ) {
      throw new ApiError(
        httpStatus.BAD_REQUEST,
        `Bookings in ${booking.status} status cannot be updated`
      );
    }

    if (user.role === UserRole.GUIDE) {
      if (booking.listing.guideId !== user.id) {
        throw new ApiError(
          httpStatus.FORBIDDEN,
          "You can only manage bookings for your own listings!"
        );
      }
      if (status === BookingStatus.CONFIRMED) {
        if (booking.status !== BookingStatus.PENDING) {
          throw new ApiError(
            httpStatus.BAD_REQUEST,
            "Only pending bookings can be accepted"
          );
        }

        await tx.$executeRaw`SELECT id FROM listings WHERE id = ${booking.listingId} FOR UPDATE`;

        const startOfDay = new Date(booking.date);
        startOfDay.setHours(0, 0, 0, 0);
        const endOfDay = new Date(booking.date);
        endOfDay.setHours(23, 59, 59, 999);

        const confirmed = await tx.booking.findMany({
          where: {
            listingId: booking.listingId,
            date: { gte: startOfDay, lte: endOfDay },
            status: { in: [BookingStatus.CONFIRMED, BookingStatus.COMPLETED] },
          },
          select: { groupSize: true },
        });

        const currentConfirmedCount = confirmed.reduce(
          (sum, b) => sum + (b.groupSize || 1),
          0
        );

        if (
          currentConfirmedCount + (booking.groupSize || 1) >
          (booking.listing.maxGroupSize || 0)
        ) {
          throw new ApiError(
            httpStatus.CONFLICT,
            `Cannot confirm! Capacity exceeded.`
          );
        }
      } else if (status === BookingStatus.CANCELLED) {
        if (booking.status !== BookingStatus.PENDING) {
          throw new ApiError(
            httpStatus.BAD_REQUEST,
            "Only pending bookings can be declined"
          );
        }
      } else if (status === BookingStatus.COMPLETED) {
        if (booking.status !== BookingStatus.CONFIRMED) {
          throw new ApiError(
            httpStatus.BAD_REQUEST,
            "Only confirmed bookings can be marked as completed"
          );
        }
      }
    } else if (user.role === UserRole.TOURIST) {
      if (booking.touristId !== user.id) {
        throw new ApiError(
          httpStatus.FORBIDDEN,
          "You can only manage your own bookings!"
        );
      }
      if (status !== BookingStatus.CANCELLED) {
        throw new ApiError(
          httpStatus.BAD_REQUEST,
          "Tourists can only cancel bookings!"
        );
      }
      if (booking.payment?.status === PaymentStatus.PAID) {
        throw new ApiError(
          httpStatus.BAD_REQUEST,
          "Paid bookings must be refunded by support/admin."
        );
      }
      if (
        booking.status !== BookingStatus.PENDING &&
        booking.status !== BookingStatus.CONFIRMED
      ) {
        throw new ApiError(
          httpStatus.BAD_REQUEST,
          "Only pending or unpaid confirmed bookings can be cancelled"
        );
      }
    } else if (
      user.role === UserRole.ADMIN ||
      user.role === UserRole.SUPER_ADMIN
    ) {
      await tx.auditLog.create({
        data: {
          actorId: user.id,
          action: "BOOKING_STATUS_UPDATED",
          entityType: "Booking",
          entityId: id,
          metadata: {
            previousStatus: booking.status,
            newStatus: status,
            reason: reason ?? null,
          },
        },
      });
    }

    const updatedBooking = await tx.booking.update({
      where: { id },
      data: {
        status,
        ...(status === BookingStatus.CANCELLED
          ? {
              cancelledBy: user.id,
              cancellationReason: reason ?? null,
            }
          : {}),
        ...(status === BookingStatus.CONFIRMED
          ? { holdExpiresAt: null }
          : {}),
      },
      include: {
        listing: { select: { title: true } },
        tourist: { select: { name: true, email: true } },
      },
    });

    return updatedBooking;
  });

  if (updated.tourist?.email) {
    emailSender(
      updated.tourist.email,
      `<p>Hi ${updated.tourist.name}, your booking for <strong>${updated.listing.title}</strong> is now <strong>${updated.status}</strong>.</p>`,
      `Tourify - Booking ${updated.status}`
    ).catch(() => {});
  }

  return updated;
};

// 5. Get all unique booked dates for a specific guide
const getBookingDatesByGuide = async (guideId: string) => {
  await releaseExpiredHolds();
  const bookings = await prisma.booking.findMany({
    where: {
      listing: { guideId },
      status: {
        in: [
          BookingStatus.PENDING,
          BookingStatus.CONFIRMED,
          BookingStatus.COMPLETED,
        ],
      },
    },
    select: { date: true },
    distinct: ["date"],
  });

  return bookings.map((booking) => booking.date);
};

// 6. Get Booked Slots for a Listing on a Specific Date
const getBookedSlots = async (listingId: string, date: string) => {
  await releaseExpiredHolds();

  const listing = await prisma.listing.findUnique({
    where: { id: listingId },
    select: { maxGroupSize: true, guideId: true },
  });

  if (!listing) {
    throw new ApiError(httpStatus.NOT_FOUND, "Listing not found!");
  }

  const queryDate = new Date(date);
  const startOfDay = new Date(queryDate);
  startOfDay.setHours(0, 0, 0, 0);
  const endOfDay = new Date(queryDate);
  endOfDay.setHours(23, 59, 59, 999);

  const blocked = await prisma.availability.findFirst({
    where: {
      guideId: listing.guideId,
      date: { gte: startOfDay, lte: endOfDay },
      isAvailable: false,
    },
    select: { id: true },
  });

  if (blocked) {
    return {
      date: startOfDay,
      totalBooked: listing.maxGroupSize || 0,
      maxGroupSize: listing.maxGroupSize,
      available: 0,
    };
  }

  const bookings = await prisma.booking.findMany({
    where: {
      listingId,
      date: { gte: startOfDay, lte: endOfDay },
      status: {
        in: [
          BookingStatus.PENDING,
          BookingStatus.CONFIRMED,
          BookingStatus.COMPLETED,
        ],
      },
    },
    select: { groupSize: true },
  });

  const totalBooked = bookings.reduce((sum, b) => sum + (b.groupSize || 1), 0);
  const available = Math.max(0, (listing.maxGroupSize || 0) - totalBooked);

  return {
    date: startOfDay,
    totalBooked,
    maxGroupSize: listing.maxGroupSize,
    available,
  };
};

export const BookingService = {
  releaseExpiredHolds,
  createBooking,
  getAllBookings,
  getSingleBooking,
  updateBookingStatus,
  getBookingDatesByGuide,
  getBookedSlots,
};
