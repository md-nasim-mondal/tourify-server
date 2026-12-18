import { beforeAll, afterAll, describe, it, expect } from "vitest";
import request from "supertest";
import * as bcrypt from "bcryptjs";
import Stripe from "stripe";
import { BookingStatus, PaymentStatus, UserRole, UserStatus } from "@prisma/client";
import app from "../src/app";
import { prisma } from "../src/shared/prisma";

const signTestStripeEvent = (payloadObj: Record<string, unknown>, secret: string) => {
  const payload = JSON.stringify(payloadObj);
  const header = Stripe.webhooks.generateTestHeaderString({
    payload,
    secret,
  });
  return { payload, header };
};

describe("Milestone 3: Atomic Booking, Hold Expiry, Concurrency & Stripe Webhooks", () => {
  let adminToken: string;
  let guideToken: string;
  let tourist1Token: string;
  let tourist2Token: string;
  let tourist1Id: string;
  let tourist2Id: string;
  let guideId: string;
  let listingId: string;

  beforeAll(async () => {
    await prisma.paymentEvent.deleteMany();
    await prisma.auditLog.deleteMany();
    await prisma.wishlistItem.deleteMany();
    await prisma.refreshToken.deleteMany();
    await prisma.verificationToken.deleteMany();
    await prisma.review.deleteMany();
    await prisma.payment.deleteMany();
    await prisma.booking.deleteMany();
    await prisma.availability.deleteMany();
    await prisma.listing.deleteMany();
    await prisma.destination.deleteMany();
    await prisma.user.deleteMany();

    const hash = await bcrypt.hash("Password123!", 8);

    await prisma.user.create({
      data: {
        email: "m3-admin@tourify.test",
        password: hash,
        name: "M3 Admin",
        role: UserRole.ADMIN,
        status: UserStatus.ACTIVE,
        isVerified: true,
      },
    });

    const guide = await prisma.user.create({
      data: {
        email: "m3-guide@tourify.test",
        password: hash,
        name: "M3 Guide",
        role: UserRole.GUIDE,
        status: UserStatus.ACTIVE,
        isVerified: true,
      },
    });
    guideId = guide.id;

    const t1 = await prisma.user.create({
      data: {
        email: "m3-t1@tourify.test",
        password: hash,
        name: "M3 Tourist 1",
        role: UserRole.TOURIST,
        status: UserStatus.ACTIVE,
        isVerified: true,
      },
    });
    tourist1Id = t1.id;

    const t2 = await prisma.user.create({
      data: {
        email: "m3-t2@tourify.test",
        password: hash,
        name: "M3 Tourist 2",
        role: UserRole.TOURIST,
        status: UserStatus.ACTIVE,
        isVerified: true,
      },
    });
    tourist2Id = t2.id;

    const listing = await prisma.listing.create({
      data: {
        title: "Limited Capacity Sunset Walk",
        description: "Intimate 4-person maximum architectural walk.",
        location: "Lisbon",
        price: 75,
        maxGroupSize: 4,
        guideId,
      },
    });
    listingId = listing.id;

    const login = async (email: string) => {
      const res = await request(app)
        .post("/api/v1/auth/login")
        .send({ email, password: "Password123!" });
      const cookies = res.headers["set-cookie"] as unknown as string[];
      return cookies
        .find((c) => c.startsWith("accessToken="))!
        .split(";")[0]
        .split("=")
        .slice(1)
        .join("=");
    };

    adminToken = await login("m3-admin@tourify.test");
    guideToken = await login("m3-guide@tourify.test");
    tourist1Token = await login("m3-t1@tourify.test");
    tourist2Token = await login("m3-t2@tourify.test");
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("1. prevents overbooking when two users book the final available spots simultaneously", async () => {
    const targetDate = new Date(Date.now() + 86400000 * 10).toISOString();

    // First book 2 of 4 spots
    const initial = await request(app)
      .post("/api/v1/bookings")
      .set("Authorization", `Bearer ${tourist1Token}`)
      .send({ listingId, date: targetDate, groupSize: 2 });
    expect(initial.status).toBe(201);

    // Two concurrent requests each trying to claim the remaining 2 spots
    const [resA, resB] = await Promise.all([
      request(app)
        .post("/api/v1/bookings")
        .set("Authorization", `Bearer ${tourist1Token}`)
        .send({ listingId, date: targetDate, groupSize: 2 }),
      request(app)
        .post("/api/v1/bookings")
        .set("Authorization", `Bearer ${tourist2Token}`)
        .send({ listingId, date: targetDate, groupSize: 2 }),
    ]);

    const statuses = [resA.status, resB.status].sort();
    expect(statuses).toEqual([201, 409]);
  });

  it("2. releases reserved capacity when an unpaid PENDING booking hold expires", async () => {
    const targetDate = new Date(Date.now() + 86400000 * 12);

    // Insert an expired hold occupying all 4 spots
    await prisma.booking.create({
      data: {
        listingId,
        touristId: tourist1Id,
        date: targetDate,
        groupSize: 4,
        totalPrice: 300,
        status: BookingStatus.PENDING,
        holdExpiresAt: new Date(Date.now() - 60_000),
      },
    });

    const slotsRes = await request(app).get(
      `/api/v1/bookings/slots/${listingId}?date=${targetDate.toISOString()}`
    );
    expect(slotsRes.status).toBe(200);
    expect(slotsRes.body.data.available).toBe(4);

    // Tourist 2 can now book all 4 spots
    const bookRes = await request(app)
      .post("/api/v1/bookings")
      .set("Authorization", `Bearer ${tourist2Token}`)
      .send({ listingId, date: targetDate.toISOString(), groupSize: 4 });
    expect(bookRes.status).toBe(201);
    expect(bookRes.body.data.totalPrice).toBe(300);
  });

  it("3 & 4 & 6. enforces Stripe webhook signature, idempotency on duplicate events, and blocks unverified frontend confirmation", async () => {
    const targetDate = new Date(Date.now() + 86400000 * 15).toISOString();

    const booking = await prisma.booking.create({
      data: {
        listingId,
        touristId: tourist1Id,
        date: new Date(targetDate),
        groupSize: 2,
        totalPrice: 150,
        status: BookingStatus.CONFIRMED,
      },
    });

    const sessionId = `cs_test_${Date.now()}`;
    const payment = await prisma.payment.create({
      data: {
        bookingId: booking.id,
        transactionId: `TXN-${Date.now()}`,
        amount: 150,
        status: PaymentStatus.PENDING,
        stripeSessionId: sessionId,
        paymentGatewayData: { stripeSessionId: sessionId },
      },
    });

    // 6. Frontend cannot verify/confirm payment before webhook settles it
    const prematureCheck = await request(app)
      .get(`/api/v1/payments/stripe/session/${sessionId}`)
      .set("Authorization", `Bearer ${tourist1Token}`);
    expect(prematureCheck.status).toBe(400);

    // 4. Invalid webhook signature must be rejected (400)
    const badSig = await request(app)
      .post("/api/v1/payments/stripe/webhook")
      .set("stripe-signature", "t=12345,v1=bad_signature")
      .set("Content-Type", "application/json")
      .send(JSON.stringify({ id: "evt_bad", type: "checkout.session.completed" }));
    expect(badSig.status).toBe(400);

    // Valid signed webhook settles payment + booking
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET!;
    const eventObj = {
      id: `evt_test_${Date.now()}`,
      object: "event",
      type: "checkout.session.completed",
      data: {
        object: {
          id: sessionId,
          object: "checkout.session",
          payment_status: "paid",
          payment_intent: `pi_test_${Date.now()}`,
        },
      },
    };
    const { payload, header } = signTestStripeEvent(eventObj, webhookSecret);

    const firstWebhook = await request(app)
      .post("/api/v1/payments/stripe/webhook")
      .set("stripe-signature", header)
      .set("Content-Type", "application/json")
      .send(payload);
    expect(firstWebhook.status).toBe(200);
    expect(firstWebhook.body.idempotent).toBe(false);
    expect(firstWebhook.body.settled).toBe(true);

    // 3. Duplicate Stripe webhook is idempotent
    const dupWebhook = await request(app)
      .post("/api/v1/payments/stripe/webhook")
      .set("stripe-signature", header)
      .set("Content-Type", "application/json")
      .send(payload);
    expect(dupWebhook.status).toBe(200);
    expect(dupWebhook.body.idempotent).toBe(true);

    // Now read-only session check succeeds
    const verifiedCheck = await request(app)
      .get(`/api/v1/payments/stripe/session/${sessionId}`)
      .set("Authorization", `Bearer ${tourist1Token}`);
    expect(verifiedCheck.status).toBe(200);
    expect(verifiedCheck.body.data.status).toBe("PAID");

    // Admin refund transitions payment to REFUNDED & booking to CANCELLED
    const refundRes = await request(app)
      .post(`/api/v1/payments/${payment.id}/refund`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ reason: "Weather cancellation" });
    expect(refundRes.status).toBe(200);
    expect(refundRes.body.data.status).toBe("REFUNDED");

    const updatedBooking = await prisma.booking.findUnique({
      where: { id: booking.id },
    });
    expect(updatedBooking?.status).toBe("CANCELLED");
  });

  it("5. blocks a user from viewing or cancelling another user's booking (IDOR)", async () => {
    const booking = await prisma.booking.create({
      data: {
        listingId,
        touristId: tourist1Id,
        date: new Date(Date.now() + 86400000 * 20),
        groupSize: 1,
        totalPrice: 75,
        status: BookingStatus.PENDING,
      },
    });

    const viewRes = await request(app)
      .get(`/api/v1/bookings/${booking.id}`)
      .set("Authorization", `Bearer ${tourist2Token}`);
    expect(viewRes.status).toBe(403);

    const cancelRes = await request(app)
      .patch(`/api/v1/bookings/${booking.id}/status`)
      .set("Authorization", `Bearer ${tourist2Token}`)
      .send({ status: "CANCELLED" });
    expect(cancelRes.status).toBe(403);

    // Guide can accept their own listing's booking
    const acceptRes = await request(app)
      .patch(`/api/v1/bookings/${booking.id}/status`)
      .set("Authorization", `Bearer ${guideToken}`)
      .send({ status: "CONFIRMED" });
    expect(acceptRes.status).toBe(200);
    expect(acceptRes.body.data.status).toBe("CONFIRMED");
  });
});
