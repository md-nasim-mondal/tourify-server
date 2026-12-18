import { BookingStatus, PaymentStatus, UserRole } from "@prisma/client";
import httpStatus from "http-status";
import Stripe from "stripe";
import PDFDocument from "pdfkit";
import envVars from "../../../config/env";
import { fileUploader } from "../../../helpers/fileUploader";
import { prisma } from "../../../shared/prisma";
import ApiError from "../../errors/ApiError";
import { IAuthUser } from "../../interfaces/common";
import emailSender from "../../utils/emailSender";

const getStripeClient = () =>
  new Stripe(envVars.STRIPE_SECRET_KEY || "sk_test_placeholder", {
    apiVersion: "2025-11-17.clover",
  });

// 1. Initiate Payment with Stripe (Owner Tourist only, server-computed price)
const initiateStripePayment = async (bookingId: string, user: IAuthUser) => {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: {
      listing: true,
      tourist: true,
    },
  });

  if (!booking) {
    throw new ApiError(httpStatus.NOT_FOUND, "Booking not found!");
  }

  if (booking.touristId !== user?.id) {
    throw new ApiError(
      httpStatus.FORBIDDEN,
      "You are not authorized to pay for this booking!"
    );
  }

  if (
    booking.status === BookingStatus.CANCELLED ||
    booking.status === BookingStatus.EXPIRED
  ) {
    throw new ApiError(
      httpStatus.BAD_REQUEST,
      `Cannot pay for a ${booking.status.toLowerCase()} booking!`
    );
  }

  if (
    booking.status !== BookingStatus.CONFIRMED &&
    booking.status !== BookingStatus.COMPLETED
  ) {
    throw new ApiError(
      httpStatus.BAD_REQUEST,
      "Booking must be accepted by the guide before payment"
    );
  }

  const existingPayment = await prisma.payment.findUnique({
    where: { bookingId },
  });

  if (existingPayment && existingPayment.status === PaymentStatus.PAID) {
    throw new ApiError(httpStatus.BAD_REQUEST, "Booking is already paid!");
  }

  const serverAmount =
    booking.totalPrice || booking.listing.price * (booking.groupSize || 1);
  const transactionId = `STRIPE-${Date.now()}`;

  const session = await getStripeClient().checkout.sessions.create({
    payment_method_types: ["card"] as const,
    line_items: [
      {
        price_data: {
          currency: "usd",
          product_data: {
            name: booking.listing.title,
            description: `Booking for ${booking.date.toLocaleDateString()}`,
            images:
              booking.listing.images.length > 0
                ? [booking.listing.images[0]].filter(
                    (img): img is string => img !== undefined
                  )
                : [],
          },
          unit_amount: Math.round(serverAmount * 100),
        },
        quantity: 1,
      },
    ],
    mode: "payment",
    success_url: `${envVars.CLIENT_URL}/payment/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${envVars.CLIENT_URL}/payment/cancel`,
    metadata: {
      bookingId,
      touristId: booking.touristId,
      transactionId,
    },
  });

  const payment = existingPayment
    ? await prisma.payment.update({
        where: { id: existingPayment.id },
        data: {
          amount: serverAmount,
          transactionId,
          status: PaymentStatus.PENDING,
          stripeSessionId: session.id,
          stripePaymentIntentId:
            typeof session.payment_intent === "string"
              ? session.payment_intent
              : null,
          paymentGatewayData: {
            ...(existingPayment.paymentGatewayData as any),
            stripeSessionId: session.id,
            reinitiatedAt: new Date().toISOString(),
          },
        },
      })
    : await prisma.payment.create({
        data: {
          bookingId,
          amount: serverAmount,
          transactionId,
          status: PaymentStatus.PENDING,
          stripeSessionId: session.id,
          stripePaymentIntentId:
            typeof session.payment_intent === "string"
              ? session.payment_intent
              : null,
          paymentGatewayData: {
            stripeSessionId: session.id,
          },
        },
      });

  return {
    paymentId: payment.id,
    transactionId,
    amount: payment.amount,
    paymentUrl: session.url,
    sessionId: session.id,
  };
};

// 2. Handle Stripe Webhook Events (Idempotent via PaymentEvent.stripeEventId)
const handleStripeWebhookEvent = async (event: Stripe.Event) => {
  const existingEvent = await prisma.paymentEvent.findUnique({
    where: { stripeEventId: event.id },
  });

  if (existingEvent) {
    return { idempotent: true, eventId: event.id };
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session;
    const paymentIntentId =
      typeof session.payment_intent === "string"
        ? session.payment_intent
        : null;

    const settled = await prisma.$transaction(async (tx) => {
      await tx.paymentEvent.create({
        data: {
          stripeEventId: event.id,
          type: event.type,
          payload: event.data.object as any,
        },
      });

      const payment = await tx.payment.findFirst({
        where: {
          OR: [
            { stripeSessionId: session.id },
            {
              paymentGatewayData: {
                path: ["stripeSessionId"],
                equals: session.id,
              },
            },
          ],
        },
        include: {
          booking: {
            include: {
              tourist: { select: { name: true, email: true } },
              listing: { select: { title: true } },
            },
          },
        },
      });

      if (!payment) {
        return null;
      }

      if (payment.status === PaymentStatus.PAID) {
        return payment;
      }

      const paid = await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: PaymentStatus.PAID,
          stripeSessionId: session.id,
          stripePaymentIntentId: paymentIntentId,
          paymentGatewayData: {
            ...(payment.paymentGatewayData as any),
            stripePaymentStatus: session.payment_status,
            paidAt: new Date().toISOString(),
          },
        },
        include: {
          booking: {
            include: {
              tourist: { select: { name: true, email: true } },
              listing: { select: { title: true } },
            },
          },
        },
      });

      if (payment.booking.status === BookingStatus.PENDING) {
        await tx.booking.update({
          where: { id: payment.bookingId },
          data: { status: BookingStatus.CONFIRMED, holdExpiresAt: null },
        });
      }

      return paid;
    });

    if (settled) {
      await generateAndStoreReceipt(settled.id).catch(() => null);
      if (settled.booking?.tourist?.email) {
        emailSender(
          settled.booking.tourist.email,
          `<p>Hi ${settled.booking.tourist.name}, your payment of <strong>$${settled.amount.toFixed(
            2
          )}</strong> for <strong>${settled.booking.listing.title}</strong> is confirmed.</p>`,
          "Tourify - Payment Confirmed"
        ).catch(() => {});
      }
    }

    return { idempotent: false, eventId: event.id, settled: Boolean(settled) };
  }

  if (event.type === "checkout.session.expired") {
    const session = event.data.object as Stripe.Checkout.Session;

    await prisma.$transaction(async (tx) => {
      await tx.paymentEvent.create({
        data: {
          stripeEventId: event.id,
          type: event.type,
          payload: event.data.object as any,
        },
      });

      const payment = await tx.payment.findFirst({
        where: { stripeSessionId: session.id },
        include: { booking: { select: { id: true, status: true } } },
      });

      if (payment && payment.status === PaymentStatus.PENDING) {
        await tx.payment.update({
          where: { id: payment.id },
          data: { status: PaymentStatus.FAILED },
        });
        if (payment.booking.status === BookingStatus.PENDING) {
          await tx.booking.update({
            where: { id: payment.bookingId },
            data: { status: BookingStatus.EXPIRED },
          });
        }
      }
    });

    return { idempotent: false, eventId: event.id };
  }

  if (event.type === "payment_intent.payment_failed") {
    const intent = event.data.object as Stripe.PaymentIntent;
    await prisma.$transaction(async (tx) => {
      await tx.paymentEvent.create({
        data: {
          stripeEventId: event.id,
          type: event.type,
          payload: event.data.object as any,
        },
      });

      await tx.payment.updateMany({
        where: {
          stripePaymentIntentId: intent.id,
          status: PaymentStatus.PENDING,
        },
        data: { status: PaymentStatus.FAILED },
      });
    });

    return { idempotent: false, eventId: event.id };
  }

  if (event.type === "charge.refunded") {
    const charge = event.data.object as Stripe.Charge;
    const intentId =
      typeof charge.payment_intent === "string" ? charge.payment_intent : null;

    await prisma.$transaction(async (tx) => {
      await tx.paymentEvent.create({
        data: {
          stripeEventId: event.id,
          type: event.type,
          payload: event.data.object as any,
        },
      });

      if (intentId) {
        const payment = await tx.payment.findUnique({
          where: { stripePaymentIntentId: intentId },
        });
        if (payment && payment.status !== PaymentStatus.REFUNDED) {
          await tx.payment.update({
            where: { id: payment.id },
            data: {
              status: PaymentStatus.REFUNDED,
              refundedAmount: (charge.amount_refunded || 0) / 100,
              refundedAt: new Date(),
            },
          });
          await tx.booking.update({
            where: { id: payment.bookingId },
            data: { status: BookingStatus.CANCELLED },
          });
        }
      }
    });

    return { idempotent: false, eventId: event.id };
  }

  // Record unhandled event idempotently
  await prisma.paymentEvent.create({
    data: {
      stripeEventId: event.id,
      type: event.type,
    },
  });

  return { idempotent: false, eventId: event.id };
};

// 3. Read-only Stripe Session Verification (Never marks payment PAID without webhook)
const getStripeSessionStatus = async (sessionId: string, user: IAuthUser) => {
  const payment = await prisma.payment.findFirst({
    where: {
      OR: [
        { stripeSessionId: sessionId },
        {
          paymentGatewayData: {
            path: ["stripeSessionId"],
            equals: sessionId,
          },
        },
      ],
    },
    include: {
      booking: {
        select: {
          id: true,
          status: true,
          touristId: true,
          listing: { select: { title: true } },
        },
      },
    },
  });

  if (!payment) {
    throw new ApiError(httpStatus.NOT_FOUND, "Payment session not found!");
  }

  const isAdmin =
    user?.role === UserRole.ADMIN || user?.role === UserRole.SUPER_ADMIN;
  if (payment.booking.touristId !== user?.id && !isAdmin) {
    throw new ApiError(
      httpStatus.FORBIDDEN,
      "You are not authorized to view this payment session!"
    );
  }

  if (payment.status !== PaymentStatus.PAID) {
    throw new ApiError(
      httpStatus.BAD_REQUEST,
      "Payment is not yet verified by Stripe webhook."
    );
  }

  return payment;
};

// 4. Admin Refund Workflow
const refundPayment = async (
  paymentId: string,
  reason: string | undefined,
  currentUser: IAuthUser
) => {
  const payment = await prisma.payment.findUniqueOrThrow({
    where: { id: paymentId },
    include: {
      booking: {
        include: {
          tourist: { select: { name: true, email: true } },
          listing: { select: { title: true } },
        },
      },
    },
  });

  if (payment.status !== PaymentStatus.PAID) {
    throw new ApiError(
      httpStatus.BAD_REQUEST,
      "Only settled PAID payments can be refunded!"
    );
  }

  let stripeRefundId: string | null = null;
  if (
    payment.stripePaymentIntentId &&
    envVars.STRIPE_SECRET_KEY &&
    !envVars.STRIPE_SECRET_KEY.startsWith("sk_test_mock")
  ) {
    const refund = await getStripeClient().refunds.create({
      payment_intent: payment.stripePaymentIntentId,
      reason: "requested_by_customer",
    });
    stripeRefundId = refund.id;
  }

  const [updated] = await prisma.$transaction([
    prisma.payment.update({
      where: { id: payment.id },
      data: {
        status: PaymentStatus.REFUNDED,
        stripeRefundId,
        refundedAmount: payment.amount,
        refundedAt: new Date(),
      },
    }),
    prisma.booking.update({
      where: { id: payment.bookingId },
      data: {
        status: BookingStatus.CANCELLED,
        cancelledBy: currentUser?.id ?? null,
        cancellationReason: reason ?? "Refunded by administrator",
      },
    }),
    prisma.auditLog.create({
      data: {
        actorId: currentUser?.id ?? null,
        action: "PAYMENT_REFUNDED",
        entityType: "Payment",
        entityId: payment.id,
        metadata: {
          amount: payment.amount,
          reason: reason ?? null,
          stripeRefundId,
        },
      },
    }),
  ]);

  if (payment.booking.tourist?.email) {
    emailSender(
      payment.booking.tourist.email,
      `<p>Hi ${payment.booking.tourist.name}, a refund of <strong>$${payment.amount.toFixed(
        2
      )}</strong> for <strong>${payment.booking.listing.title}</strong> has been processed.</p>`,
      "Tourify - Payment Refunded"
    ).catch(() => {});
  }

  return updated;
};

// 5. Get Payment Status (With IDOR authorization check)
const getPaymentStatus = async (paymentId: string, user: IAuthUser) => {
  const payment = await prisma.payment.findUniqueOrThrow({
    where: { id: paymentId },
    include: {
      booking: {
        include: {
          listing: {
            select: {
              title: true,
              guideId: true,
              guide: { select: { name: true } },
            },
          },
        },
      },
    },
  });

  const isTourist = payment.booking.touristId === user?.id;
  const isGuide = payment.booking.listing.guideId === user?.id;
  const isAdmin =
    user?.role === UserRole.ADMIN || user?.role === UserRole.SUPER_ADMIN;

  if (!isTourist && !isGuide && !isAdmin) {
    throw new ApiError(
      httpStatus.FORBIDDEN,
      "You are not authorized to view this payment!"
    );
  }

  return payment;
};

const generateAndStoreReceipt = async (paymentId: string) => {
  const payment = await prisma.payment.findUniqueOrThrow({
    where: { id: paymentId },
    include: {
      booking: {
        include: {
          listing: {
            select: {
              title: true,
              guideId: true,
              guide: { select: { name: true } },
            },
          },
          tourist: { select: { name: true, email: true } },
        },
      },
    },
  });

  const doc = new PDFDocument({ size: "A4", margin: 50 });
  const chunks: Buffer[] = [];
  doc.on("data", (d: Buffer) => chunks.push(d));
  const done: Promise<Buffer> = new Promise((resolve) => {
    doc.on("end", () => resolve(Buffer.concat(chunks)));
  });

  doc.fillColor("#111827").fontSize(22).text("Tourify Payment Receipt", {
    align: "center",
  });
  doc.moveDown(1.5);
  doc.fontSize(12).fillColor("#374151");
  doc.text(`Payment ID: ${payment.id}`);
  doc.text(`Transaction ID: ${payment.transactionId}`);
  doc.text(`Status: ${payment.status}`);
  doc.text(`Amount: $${payment.amount.toFixed(2)}`);
  doc.text(`Tour: ${payment.booking?.listing?.title}`);
  doc.text(`Tourist: ${payment.booking?.tourist?.name}`);
  doc.text(`Guide: ${payment.booking?.listing?.guide?.name}`);
  doc.end();

  const buffer = await done;
  if (
    envVars.NODE_ENV === "test" ||
    !envVars.cloudinary.CLOUDINARY_CLOUD_NAME
  ) {
    return null;
  }

  const upload = await fileUploader.uploadBufferToCloudinary(
    buffer,
    `receipt-${payment.id}`,
    "raw",
    "pdf"
  );
  await prisma.payment.update({
    where: { id: payment.id },
    data: {
      paymentGatewayData: {
        ...(payment.paymentGatewayData as any),
        receiptUrl: upload.secure_url,
      },
    },
  });
  return upload.secure_url;
};

const getReceiptUrl = async (paymentId: string, user: IAuthUser) => {
  const payment = await prisma.payment.findUniqueOrThrow({
    where: { id: paymentId },
    include: { booking: { include: { listing: true } } },
  });
  const touristOwns = payment.booking.touristId === user?.id;
  const guideOwns = payment.booking.listing.guideId === user?.id;
  const isAdmin = ["ADMIN", "SUPER_ADMIN"].includes(user?.role || "");
  if (!touristOwns && !guideOwns && !isAdmin) {
    throw new ApiError(
      httpStatus.FORBIDDEN,
      "Not authorized to access this receipt"
    );
  }
  let receiptUrl =
    typeof payment.paymentGatewayData === "object" &&
    payment.paymentGatewayData !== null &&
    "receiptUrl" in (payment.paymentGatewayData as any)
      ? (payment.paymentGatewayData as any).receiptUrl
      : null;
  if (!receiptUrl) {
    receiptUrl = await generateAndStoreReceipt(payment.id);
  }
  if (!receiptUrl) {
    throw new ApiError(
      httpStatus.NOT_FOUND,
      "Receipt URL is not available (Cloudinary not configured)"
    );
  }
  return receiptUrl;
};

const getGuidePayments = async (options: any, user: any) => {
  const page = Number(options.page) || 1;
  const limit = Number(options.limit) || 10;
  const skip = (page - 1) * limit;

  const result = await prisma.payment.findMany({
    where: {
      booking: { listing: { guideId: user.id } },
      status: PaymentStatus.PAID,
    },
    skip,
    take: limit,
    orderBy: { createdAt: "desc" },
    include: {
      booking: {
        include: {
          listing: { select: { title: true } },
          tourist: { select: { name: true, email: true } },
        },
      },
    },
  });

  const total = await prisma.payment.count({
    where: {
      booking: { listing: { guideId: user.id } },
      status: PaymentStatus.PAID,
    },
  });

  const earningsAgg = await prisma.payment.aggregate({
    _sum: { amount: true },
    where: {
      booking: { listing: { guideId: user.id } },
      status: PaymentStatus.PAID,
    },
  });

  return {
    meta: { page, limit, total },
    data: result,
    totalEarnings: earningsAgg._sum.amount || 0,
  };
};

export const PaymentService = {
  initiateStripePayment,
  handleStripeWebhookEvent,
  getStripeSessionStatus,
  refundPayment,
  getPaymentStatus,
  getReceiptUrl,
  getGuidePayments,
  async getAllPayments(options: any, _user: any) {
    const page = Number(options.page) || 1;
    const limit = Number(options.limit) || 10;
    const skip = (page - 1) * limit;
    const whereConditions: any = {};
    if (_user.role === UserRole.TOURIST) {
      whereConditions.booking = { touristId: _user.id };
    } else if (_user.role === UserRole.GUIDE) {
      whereConditions.booking = { listing: { guideId: _user.id } };
    }

    const result = await prisma.payment.findMany({
      where: whereConditions,
      skip,
      take: limit,
      orderBy: { createdAt: "desc" },
      include: {
        booking: {
          include: {
            listing: { select: { title: true, guideId: true } },
            tourist: { select: { name: true, email: true } },
          },
        },
      },
    });
    const total = await prisma.payment.count({ where: whereConditions });
    return { meta: { page, limit, total }, data: result };
  },
  async releaseGuidePayout(paymentId: string, currentUser?: IAuthUser) {
    const payment = await prisma.payment.findUniqueOrThrow({
      where: { id: paymentId },
      include: { booking: { include: { listing: true } } },
    });
    if (payment.status !== PaymentStatus.PAID) {
      throw new ApiError(httpStatus.BAD_REQUEST, "Payment not settled");
    }
    const existingGateway = (payment.paymentGatewayData as any) || {};
    if (existingGateway.payoutReleasedAt) {
      throw new ApiError(httpStatus.CONFLICT, "Payout already released");
    }
    const booking = payment.booking;
    if (booking.status !== BookingStatus.COMPLETED) {
      throw new ApiError(httpStatus.BAD_REQUEST, "Booking not completed");
    }
    const platformFeeRate = 0.1;
    const payoutAmount =
      (payment.amount || booking.listing.price) * (1 - platformFeeRate);

    const [updated] = await prisma.$transaction([
      prisma.payment.update({
        where: { id: paymentId },
        data: {
          paymentGatewayData: {
            ...existingGateway,
            payoutReleasedAt: new Date().toISOString(),
            payoutAmount,
            guideId: booking.listing.guideId,
          },
        },
      }),
      prisma.auditLog.create({
        data: {
          actorId: currentUser?.id ?? null,
          action: "GUIDE_PAYOUT_RELEASED",
          entityType: "Payment",
          entityId: paymentId,
          metadata: { payoutAmount, guideId: booking.listing.guideId },
        },
      }),
    ]);
    return updated;
  },
};
