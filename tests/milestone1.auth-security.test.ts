import { beforeAll, afterAll, describe, it, expect } from "vitest";
import request from "supertest";
import * as bcrypt from "bcryptjs";
import { UserRole, UserStatus, VerificationTokenType } from "@prisma/client";
import crypto from "crypto";

// Configure isolated local test environment BEFORE importing app/prisma
process.env.NODE_ENV = "test";
process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL ||
  "postgresql://tourify@localhost:5433/tourify_test?host=/home/nasim/.local/share/tourify-pg/run";
process.env.DIRECT_URL = process.env.DATABASE_URL;
process.env.JWT_SECRET = "test_jwt_secret_key_min_32_characters_long";
process.env.REFRESH_TOKEN_SECRET = "test_refresh_secret_key_min_32_chars_long";
process.env.RESET_PASS_SECRET = "test_reset_secret_key_min_32_chars_long";
process.env.CLIENT_URL = "http://localhost:3000";
process.env.STRIPE_SECRET_KEY = "sk_test_mock_key";
process.env.STRIPE_WEBHOOK_SECRET = "whsec_test_mock_secret";

import app from "../src/app";
import { prisma } from "../src/shared/prisma";

const extractCookie = (setCookieHeader: string[] | undefined, name: string) => {
  if (!setCookieHeader) return null;
  const match = setCookieHeader.find((c) => c.startsWith(`${name}=`));
  if (!match) return null;
  return match.split(";")[0].split("=").slice(1).join("=");
};

describe("Milestone 1: Auth, RBAC, Mass-Assignment & Security", () => {
  let superAdminId: string;
  let adminId: string;
  let guideId: string;
  let tourist1Id: string;
  let tourist2Id: string;
  let listingId: string;
  let booking1Id: string;
  let payment1Id: string;

  let adminToken: string;
  let tourist1Token: string;
  let tourist2Token: string;
  let guideToken: string;

  beforeAll(async () => {
    // Clean test DB in safe FK order
    await prisma.auditLog.deleteMany();
    await prisma.refreshToken.deleteMany();
    await prisma.verificationToken.deleteMany();
    await prisma.review.deleteMany();
    await prisma.payment.deleteMany();
    await prisma.booking.deleteMany();
    await prisma.availability.deleteMany();
    await prisma.userBadge.deleteMany();
    await prisma.listing.deleteMany();
    await prisma.user.deleteMany();

    const hash = await bcrypt.hash("Password123!", 8);

    const superAdmin = await prisma.user.create({
      data: {
        email: "super@tourify.test",
        password: hash,
        name: "Super Admin",
        role: UserRole.SUPER_ADMIN,
        status: UserStatus.ACTIVE,
        isVerified: true,
      },
    });
    superAdminId = superAdmin.id;

    const admin = await prisma.user.create({
      data: {
        email: "admin@tourify.test",
        password: hash,
        name: "Admin User",
        role: UserRole.ADMIN,
        status: UserStatus.ACTIVE,
        isVerified: true,
      },
    });
    adminId = admin.id;

    const guide = await prisma.user.create({
      data: {
        email: "guide@tourify.test",
        password: hash,
        name: "Guide User",
        role: UserRole.GUIDE,
        status: UserStatus.ACTIVE,
        isVerified: true,
      },
    });
    guideId = guide.id;

    const t1 = await prisma.user.create({
      data: {
        email: "tourist1@tourify.test",
        password: hash,
        name: "Tourist One",
        role: UserRole.TOURIST,
        status: UserStatus.ACTIVE,
        isVerified: true,
      },
    });
    tourist1Id = t1.id;

    const t2 = await prisma.user.create({
      data: {
        email: "tourist2@tourify.test",
        password: hash,
        name: "Tourist Two",
        role: UserRole.TOURIST,
        status: UserStatus.ACTIVE,
        isVerified: true,
      },
    });
    tourist2Id = t2.id;

    const listing = await prisma.listing.create({
      data: {
        title: "Old Town Walk",
        description: "A guided historical walking tour through old town.",
        location: "Kyoto",
        price: 50,
        maxGroupSize: 6,
        guideId,
      },
    });
    listingId = listing.id;

    const booking = await prisma.booking.create({
      data: {
        touristId: tourist1Id,
        listingId,
        date: new Date(Date.now() + 86400000 * 5),
        groupSize: 2,
        totalPrice: 100,
        status: "CONFIRMED",
      },
    });
    booking1Id = booking.id;

    const payment = await prisma.payment.create({
      data: {
        bookingId: booking1Id,
        transactionId: `TXN-${Date.now()}`,
        amount: 100,
        status: "PENDING",
      },
    });
    payment1Id = payment.id;

    const login = async (email: string) => {
      const res = await request(app)
        .post("/api/v1/auth/login")
        .send({ email, password: "Password123!" });
      return extractCookie(res.headers["set-cookie"] as unknown as string[], "accessToken")!;
    };

    adminToken = await login("admin@tourify.test");
    guideToken = await login("guide@tourify.test");
    tourist1Token = await login("tourist1@tourify.test");
    tourist2Token = await login("tourist2@tourify.test");
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("returns health check and Helmet security headers", async () => {
    const res = await request(app).get("/api/v1/health");
    expect(res.status).toBe(200);
    expect(res.body.database).toBe("connected");
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
    expect(res.headers["x-frame-options"]).toBeDefined();
  });

  it("blocks public signup with ADMIN or SUPER_ADMIN role", async () => {
    const res = await request(app).post("/api/v1/auth/register").send({
      name: "Hacker",
      email: "hacker@tourify.test",
      password: "Password123!",
      role: "SUPER_ADMIN",
    });
    expect(res.status).toBe(400);
  });

  it("registers user, verifies email once, and rejects token replay", async () => {
    const regRes = await request(app).post("/api/v1/auth/register").send({
      name: "New Traveler",
      email: "newbie@tourify.test",
      password: "Password123!",
      role: "TOURIST",
    });
    expect(regRes.status).toBe(201);

    // Unverified user cannot login
    const earlyLogin = await request(app).post("/api/v1/auth/login").send({
      email: "newbie@tourify.test",
      password: "Password123!",
    });
    expect(earlyLogin.status).toBe(403);

    // Create a known raw verification token for deterministic test
    const rawToken = "known_verify_token_1234567890";
    const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
    await prisma.verificationToken.create({
      data: {
        tokenHash,
        userId: regRes.body.data.id,
        type: VerificationTokenType.EMAIL_VERIFY,
        expiresAt: new Date(Date.now() + 3600000),
      },
    });

    const verifyRes = await request(app)
      .post("/api/v1/auth/verify-email")
      .send({ token: rawToken });
    expect(verifyRes.status).toBe(200);

    // Replay must fail
    const replayRes = await request(app)
      .post("/api/v1/auth/verify-email")
      .send({ token: rawToken });
    expect(replayRes.status).toBe(403);
  });

  it("rotates refresh token, detects reuse, and revokes on logout", async () => {
    const loginRes = await request(app).post("/api/v1/auth/login").send({
      email: "tourist1@tourify.test",
      password: "Password123!",
    });
    expect(loginRes.status).toBe(200);
    const cookies = loginRes.headers["set-cookie"] as unknown as string[];
    const refresh1 = extractCookie(cookies, "refreshToken")!;
    expect(refresh1).toBeTruthy();

    // Rotate once
    const refreshRes = await request(app)
      .post("/api/v1/auth/refresh-token")
      .set("Cookie", [`refreshToken=${refresh1}`]);
    expect(refreshRes.status).toBe(200);
    const refresh2 = extractCookie(
      refreshRes.headers["set-cookie"] as unknown as string[],
      "refreshToken"
    )!;
    expect(refresh2).toBeTruthy();
    expect(refresh2).not.toBe(refresh1);

    // Reusing old refresh1 triggers reuse detection & revokes refresh2 too
    const reuseRes = await request(app)
      .post("/api/v1/auth/refresh-token")
      .set("Cookie", [`refreshToken=${refresh1}`]);
    expect(reuseRes.status).toBe(403);

    const afterReuseRes = await request(app)
      .post("/api/v1/auth/refresh-token")
      .set("Cookie", [`refreshToken=${refresh2}`]);
    expect(afterReuseRes.status).toBe(403);

    // Fresh login + logout revokes session
    const login2 = await request(app).post("/api/v1/auth/login").send({
      email: "tourist1@tourify.test",
      password: "Password123!",
    });
    const refresh3 = extractCookie(
      login2.headers["set-cookie"] as unknown as string[],
      "refreshToken"
    )!;

    const logoutRes = await request(app)
      .post("/api/v1/auth/logout")
      .set("Cookie", [`refreshToken=${refresh3}`]);
    expect(logoutRes.status).toBe(200);

    const afterLogoutRefresh = await request(app)
      .post("/api/v1/auth/refresh-token")
      .set("Cookie", [`refreshToken=${refresh3}`]);
    expect(afterLogoutRefresh.status).toBe(403);
  });

  it("prevents mass assignment on update-my-profile and redacts password", async () => {
    const attackRes = await request(app)
      .patch("/api/v1/users/update-my-profile")
      .set("Authorization", `Bearer ${tourist1Token}`)
      .send({
        name: "Hacked Name",
        role: "SUPER_ADMIN",
        isVerified: true,
      });
    expect(attackRes.status).toBe(400);

    const validRes = await request(app)
      .patch("/api/v1/users/update-my-profile")
      .set("Authorization", `Bearer ${tourist1Token}`)
      .send({ name: "Tourist One Updated" });
    expect(validRes.status).toBe(200);
    expect(validRes.body.data.name).toBe("Tourist One Updated");
    expect(validRes.body.data.role).toBe("TOURIST");
    expect(validRes.body.data.password).toBeUndefined();
  });

  it("enforces RBAC and blocks ADMIN from modifying or assigning SUPER_ADMIN", async () => {
    const touristListUsers = await request(app)
      .get("/api/v1/users")
      .set("Authorization", `Bearer ${tourist1Token}`);
    expect(touristListUsers.status).toBe(403);

    const adminPromoteSelf = await request(app)
      .patch(`/api/v1/users/${adminId}/role`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ role: "SUPER_ADMIN" });
    expect(adminPromoteSelf.status).toBe(403);

    const adminBlockSuper = await request(app)
      .patch(`/api/v1/users/${superAdminId}/status`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "BLOCKED" });
    expect(adminBlockSuper.status).toBe(403);
  });

  it("invalidates existing accessToken when password is reset (single-use token)", async () => {
    const loginRes = await request(app).post("/api/v1/auth/login").send({
      email: "tourist2@tourify.test",
      password: "Password123!",
    });
    const oldAccess = extractCookie(
      loginRes.headers["set-cookie"] as unknown as string[],
      "accessToken"
    )!;

    // Non-enumerating forgot password
    const forgotUnknown = await request(app)
      .post("/api/v1/auth/forgot-password")
      .send({ email: "nonexistent@tourify.test" });
    expect(forgotUnknown.status).toBe(200);

    const rawReset = "known_reset_token_1234567890";
    const tokenHash = crypto.createHash("sha256").update(rawReset).digest("hex");
    await prisma.verificationToken.create({
      data: {
        tokenHash,
        userId: tourist2Id,
        type: VerificationTokenType.PASSWORD_RESET,
        expiresAt: new Date(Date.now() + 900000),
      },
    });

    const resetRes = await request(app)
      .post("/api/v1/auth/reset-password")
      .send({ token: rawReset, password: "NewPassword123!" });
    expect(resetRes.status).toBe(200);

    // Replay reset token fails
    const replayReset = await request(app)
      .post("/api/v1/auth/reset-password")
      .send({ token: rawReset, password: "AnotherPassword123!" });
    expect(replayReset.status).toBe(403);

    // Old accessToken is now rejected due to tokenVersion increment
    const oldMeRes = await request(app)
      .get("/api/v1/users/me")
      .set("Authorization", `Bearer ${oldAccess}`);
    expect(oldMeRes.status).toBe(401);
  });

  it("prevents payment bypasses, IDORs, and rejects invalid Stripe webhook signatures", async () => {
    const t2Login = await request(app).post("/api/v1/auth/login").send({
      email: "tourist2@tourify.test",
      password: "NewPassword123!",
    });
    const freshTourist2Token = extractCookie(
      t2Login.headers["set-cookie"] as unknown as string[],
      "accessToken"
    )!;

    // Removed manual /payments/confirm bypass
    const bypassRes = await request(app)
      .post("/api/v1/payments/confirm")
      .set("Authorization", `Bearer ${freshTourist2Token}`)
      .send({ paymentId: payment1Id });
    expect(bypassRes.status).toBe(404);

    // Tourist 2 cannot view or initiate payment for Tourist 1's booking/payment
    const idorStatus = await request(app)
      .get(`/api/v1/payments/${payment1Id}/status`)
      .set("Authorization", `Bearer ${freshTourist2Token}`);
    expect(idorStatus.status).toBe(403);

    const idorInitiate = await request(app)
      .post("/api/v1/payments/stripe/initiate")
      .set("Authorization", `Bearer ${freshTourist2Token}`)
      .send({ bookingId: booking1Id });
    expect(idorInitiate.status).toBe(403);

    // Invalid Stripe webhook signature rejected
    const webhookRes = await request(app)
      .post("/api/v1/payments/stripe/webhook")
      .set("stripe-signature", "t=123,v1=invalid")
      .set("Content-Type", "application/json")
      .send(JSON.stringify({ id: "evt_fake", type: "checkout.session.completed" }));
    expect(webhookRes.status).toBe(400);
  });

  it("serves /listings/map-data before /:id and rejects negative listing prices", async () => {
    const mapRes = await request(app).get("/api/v1/listings/map-data");
    expect(mapRes.status).toBe(200);
    expect(mapRes.body.success).toBe(true);

    const negPrice = await request(app)
      .post("/api/v1/listings")
      .set("Authorization", `Bearer ${guideToken}`)
      .send({
        data: JSON.stringify({
          title: "Bad Price Tour",
          description: "Invalid negative price tour",
          location: "Tokyo",
          price: -10,
        }),
      });
    expect(negPrice.status).toBe(400);
  });
});
