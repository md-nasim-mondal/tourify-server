import { z } from "zod";

const initiateStripeValidation = z.object({
  body: z
    .object({
      bookingId: z.string().uuid("Valid bookingId is required"),
    })
    .strict(),
});

const confirmStripeValidation = z.object({
  body: z
    .object({
      sessionId: z.string().min(10, "Valid sessionId is required"),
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

export const PaymentValidation = {
  initiateStripeValidation,
  confirmStripeValidation,
  releasePayoutValidation,
};
