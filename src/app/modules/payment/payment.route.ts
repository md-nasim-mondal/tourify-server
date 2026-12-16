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

// Tourist confirms Stripe checkout session (verifies session via Stripe API + ownership)
router.post(
  "/stripe/confirm",
  auth(UserRole.TOURIST),
  validateRequest(PaymentValidation.confirmStripeValidation),
  PaymentController.stripeConfirm
);

// Get Payment Status (Owner Tourist, Listing Guide, or Admin)
router.get(
  "/:paymentId/status",
  auth(UserRole.TOURIST, UserRole.ADMIN, UserRole.SUPER_ADMIN, UserRole.GUIDE),
  PaymentController.getPaymentStatus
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
