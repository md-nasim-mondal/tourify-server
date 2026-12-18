import express from "express";
import { PaymentController } from "./payment.controller";
import auth from "../../middlewares/auth";
import { UserRole } from "@prisma/client";
import validateRequest from "../../middlewares/validateRequest";
import { PaymentValidation } from "./payment.validation";

const router = express.Router();

router.get(
  "/",
  auth(UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.TOURIST),
  PaymentController.getAllPayments
);

router.get(
  "/my-payments",
  auth(UserRole.GUIDE),
  PaymentController.getGuidePayments
);

// Tourist initiates Stripe payment (own booking only)
router.post(
  "/stripe/initiate",
  auth(UserRole.TOURIST),
  validateRequest(PaymentValidation.initiateStripeValidation),
  PaymentController.initiateStripePayment
);

// Note: /stripe/webhook is mounted directly in app.ts BEFORE express.json()

// Read-only Stripe session verification (settled by Stripe webhook; never mutates payment state)
router.get(
  "/stripe/session/:sessionId",
  auth(UserRole.TOURIST, UserRole.ADMIN, UserRole.SUPER_ADMIN),
  PaymentController.getStripeSessionStatus
);

// Get Payment Status (Owner Tourist, Listing Guide, or Admin)
router.get(
  "/:paymentId/status",
  auth(UserRole.TOURIST, UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.GUIDE),
  PaymentController.getPaymentStatus
);

// Admin refunds a paid booking
router.post(
  "/:paymentId/refund",
  auth(UserRole.ADMIN, UserRole.SUPER_ADMIN),
  validateRequest(PaymentValidation.refundPaymentValidation),
  PaymentController.refundPayment
);

router.post(
  "/release-payout",
  auth(UserRole.ADMIN, UserRole.SUPER_ADMIN),
  validateRequest(PaymentValidation.releasePayoutValidation),
  PaymentController.releasePayout
);

// Get Receipt (redirects to Cloudinary)
router.get(
  "/:paymentId/receipt",
  auth(UserRole.TOURIST, UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.GUIDE),
  PaymentController.getReceipt
);

export const PaymentRoutes = router;
