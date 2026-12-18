import { BookingStatus } from "@prisma/client";
import { z } from "zod";

const createBookingValidation = z.object({
  body: z
    .object({
      listingId: z.string().uuid("Valid listingId is required"),
      date: z.string({ error: "Date is required" }).min(4),
      groupSize: z.coerce.number().int().min(1).max(100).default(1),
    })
    .strict(),
});

const updateBookingStatusValidation = z.object({
  body: z
    .object({
      status: z.enum([
        BookingStatus.PENDING,
        BookingStatus.CONFIRMED,
        BookingStatus.CANCELLED,
        BookingStatus.COMPLETED,
      ]),
      reason: z.string().max(500).optional(),
    })
    .strict(),
});

export const BookingValidation = {
  createBookingValidation,
  updateBookingStatusValidation,
};
