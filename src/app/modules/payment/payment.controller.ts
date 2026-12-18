import { Request, Response } from "express";
import httpStatus from "http-status";
import Stripe from "stripe";
import catchAsync from "../../../shared/catchAsync";
import sendResponse from "../../../shared/sendResponse";
import envVars from "../../../config/env";
import { IAuthUser } from "../../interfaces/common";
import { PaymentService } from "./payment.service";

const getStripeClient = () =>
  new Stripe(envVars.STRIPE_SECRET_KEY || "sk_test_placeholder", {
    apiVersion: "2026-02-25.clover",
  });

const initiateStripePayment = catchAsync(
  async (req: Request & { user?: IAuthUser }, res: Response) => {
    const { bookingId } = req.body;
    const result = await PaymentService.initiateStripePayment(
      bookingId,
      req.user as IAuthUser
    );
    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Stripe payment initiated successfully!",
      data: result,
    });
  }
);

const stripeWebhook = catchAsync(async (req: Request, res: Response) => {
  const sig = req.headers["stripe-signature"] as string;
  const endpointSecret = envVars.STRIPE_WEBHOOK_SECRET || "";

  if (!sig || !endpointSecret) {
    return res.status(400).send("Webhook Error: Missing signature or secret");
  }

  let event: Stripe.Event;
  try {
    event = getStripeClient().webhooks.constructEvent(
      req.body,
      sig,
      endpointSecret
    );
  } catch (err: any) {
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  const result = await PaymentService.handleStripeWebhookEvent(event);
  return res.status(200).json({ received: true, ...result });
});

const getStripeSessionStatus = catchAsync(
  async (req: Request & { user?: IAuthUser }, res: Response) => {
    const { sessionId } = req.params;
    const result = await PaymentService.getStripeSessionStatus(
      sessionId as string,
      req.user as IAuthUser
    );
    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Payment session status retrieved!",
      data: result,
    });
  }
);

const getPaymentStatus = catchAsync(
  async (req: Request & { user?: IAuthUser }, res: Response) => {
    const { paymentId } = req.params;
    const result = await PaymentService.getPaymentStatus(
      paymentId as string,
      req.user as IAuthUser
    );
    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Payment status fetched successfully!",
      data: result,
    });
  }
);

const refundPayment = catchAsync(
  async (req: Request & { user?: IAuthUser }, res: Response) => {
    const { paymentId } = req.params;
    const result = await PaymentService.refundPayment(
      paymentId as string,
      req.body?.reason,
      req.user as IAuthUser
    );
    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Payment refunded successfully!",
      data: result,
    });
  }
);

const getAllPayments = catchAsync(
  async (req: Request & { user?: IAuthUser }, res: Response) => {
    const result = await PaymentService.getAllPayments(
      req.query,
      req.user as IAuthUser
    );
    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Payments fetched successfully!",
      meta: result.meta,
      data: result.data,
    });
  }
);

const releasePayout = catchAsync(
  async (req: Request & { user?: IAuthUser }, res: Response) => {
    const { paymentId } = req.body as { paymentId: string };
    const result = await PaymentService.releaseGuidePayout(
      paymentId,
      req.user as IAuthUser
    );
    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Guide payout released successfully!",
      data: result,
    });
  }
);

const getReceipt = catchAsync(
  async (req: Request & { user?: IAuthUser }, res: Response) => {
    const { paymentId } = req.params as { paymentId: string };
    const receiptUrl = await PaymentService.getReceiptUrl(
      paymentId,
      req.user as IAuthUser
    );
    res.redirect(receiptUrl);
  }
);

const getGuidePayments = catchAsync(
  async (req: Request & { user?: IAuthUser }, res: Response) => {
    const result = await PaymentService.getGuidePayments(req.query, req.user);
    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Guide payments fetched successfully!",
      meta: result.meta,
      data: {
        payments: result.data,
        totalEarnings: result.totalEarnings,
      },
    });
  }
);

export const PaymentController = {
  initiateStripePayment,
  stripeWebhook,
  getStripeSessionStatus,
  getAllPayments,
  refundPayment,
  releasePayout,
  getPaymentStatus,
  getReceipt,
  getGuidePayments,
};
