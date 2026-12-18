import { z } from "zod";

const initiateStripeValidation = z.object({
  body: z
    .object({
      bookingId: z.string().uuid("Valid bookingId is required"),
    })
    .strict(),
});

const releasePayoutValidation = z.object({
  body: z
    .object({
      paymentId: z.string().uuid("Valid paymentId is required"),
    })
    .strict(),
});

const refundPaymentValidation = z.object({
  body: z
    .object({
      reason: z.string().max(500).optional(),
    })
    .strict(),
});

export const PaymentValidation = {
  initiateStripeValidation,
  releasePayoutValidation,
  refundPaymentValidation,
};
