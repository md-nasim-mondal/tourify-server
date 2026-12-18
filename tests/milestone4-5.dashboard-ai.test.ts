import { beforeAll, describe, it, expect } from "vitest";
import request from "supertest";
import * as bcrypt from "bcryptjs";
import { ListingStatus, UserRole, UserStatus } from "@prisma/client";
import app from "../src/app";
import { prisma } from "../src/shared/prisma";

describe("Milestone 4 & 5: Guide Availability Scoping, Admin Audit Logs & Grounded AI Planner", () => {
  let adminToken: string;
  let guide1Token: string;
  let guide2Token: string;
  let touristToken: string;
  let activeListingId: string;

  beforeAll(async () => {
    await prisma.auditLog.deleteMany();
    await prisma.wishlistItem.deleteMany();
    await prisma.paymentEvent.deleteMany();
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

    const admin = await prisma.user.create({
      data: {
        email: "m4-admin@tourify.test",
        password: hash,
        name: "M4 Admin",
        role: UserRole.ADMIN,
        status: UserStatus.ACTIVE,
        isVerified: true,
      },
    });

    const guide1 = await prisma.user.create({
      data: {
        email: "m4-guide1@tourify.test",
        password: hash,
        name: "M4 Guide One",
        role: UserRole.GUIDE,
        status: UserStatus.ACTIVE,
        isVerified: true,
      },
    });

    const guide2 = await prisma.user.create({
      data: {
        email: "m4-guide2@tourify.test",
        password: hash,
        name: "M4 Guide Two",
        role: UserRole.GUIDE,
        status: UserStatus.ACTIVE,
        isVerified: true,
      },
    });

    await prisma.user.create({
      data: {
        email: "m4-tourist@tourify.test",
        password: hash,
        name: "M4 Tourist",
        role: UserRole.TOURIST,
        status: UserStatus.ACTIVE,
        isVerified: true,
      },
    });

    await prisma.availability.create({
      data: {
        guideId: guide1.id,
        date: new Date("2027-06-01T00:00:00.000Z"),
        startTime: new Date("2027-06-01T09:00:00.000Z"),
        endTime: new Date("2027-06-01T17:00:00.000Z"),
        isAvailable: false,
      },
    });

    await prisma.availability.create({
      data: {
        guideId: guide2.id,
        date: new Date("2027-06-02T00:00:00.000Z"),
        startTime: new Date("2027-06-02T09:00:00.000Z"),
        endTime: new Date("2027-06-02T17:00:00.000Z"),
        isAvailable: false,
      },
    });

    await prisma.auditLog.create({
      data: {
        actorId: admin.id,
        action: "GUIDE_VERIFIED",
        entityType: "User",
        entityId: guide1.id,
        metadata: { verified: true },
      },
    });

    const active = await prisma.listing.create({
      data: {
        title: "Lisbon Alfama Sunset Walk",
        description: "Explore Alfama viewpoints and Fado alleys.",
        location: "Lisbon, Portugal",
        latitude: 38.7117,
        longitude: -9.1303,
        price: 65,
        maxGroupSize: 8,
        category: "Culture, Walking",
        categories: ["Culture", "Walking"],
        languages: ["English", "Portuguese"],
        guideId: guide1.id,
        status: ListingStatus.ACTIVE,
        duration: "3 hours",
        images: ["https://images.unsplash.com/photo-1555881400-74d7acaacd8b"],
      },
    });
    activeListingId = active.id;

    await prisma.listing.create({
      data: {
        title: "Lisbon Secret Blocked Tour",
        description: "Should never appear in grounded AI results.",
        location: "Lisbon, Portugal",
        price: 40,
        maxGroupSize: 4,
        category: "Culture",
        categories: ["Culture"],
        languages: ["English"],
        guideId: guide2.id,
        status: ListingStatus.BLOCKED,
        duration: "2 hours",
        images: ["https://images.unsplash.com/photo-1555881400-74d7acaacd8b"],
      },
    });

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

    adminToken = await login("m4-admin@tourify.test");
    guide1Token = await login("m4-guide1@tourify.test");
    guide2Token = await login("m4-guide2@tourify.test");
    touristToken = await login("m4-tourist@tourify.test");
  });

  it("scopes GET /availabilities/my-availability strictly to the logged-in guide", async () => {
    const res1 = await request(app)
      .get("/api/v1/availabilities/my-availability")
      .set("Authorization", `Bearer ${guide1Token}`);

    expect(res1.status).toBe(200);
    expect(res1.body.data).toHaveLength(1);
    expect(res1.body.data[0].date).toContain("2027-06-01");

    const res2 = await request(app)
      .get("/api/v1/availabilities/my-availability")
      .set("Authorization", `Bearer ${guide2Token}`);

    expect(res2.status).toBe(200);
    expect(res2.body.data).toHaveLength(1);
    expect(res2.body.data[0].date).toContain("2027-06-02");
  });

  it("restricts GET /meta/audit-logs to ADMIN/SUPER_ADMIN", async () => {
    const forbidden = await request(app)
      .get("/api/v1/meta/audit-logs")
      .set("Authorization", `Bearer ${touristToken}`);
    expect(forbidden.status).toBe(403);

    const allowed = await request(app)
      .get("/api/v1/meta/audit-logs")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(allowed.status).toBe(200);
    expect(allowed.body.data.length).toBeGreaterThanOrEqual(1);
    expect(allowed.body.data[0].action).toBe("GUIDE_VERIFIED");
  });

  it("generates grounded itinerary using only ACTIVE DB tours via deterministic fallback", async () => {
    const res = await request(app).post("/api/v1/ai/plan-trip").send({
      destination: "Lisbon",
      days: 2,
      budget: 500,
      travelersCount: 2,
      interests: ["Culture"],
    });

    expect(res.status).toBe(200);
    expect(res.body.data.source).toBe("deterministic-fallback");
    expect(res.body.data.isAiGenerated).toBe(false);
    expect(res.body.data.itinerary).toHaveLength(2);
    expect(res.body.data.availableMatchingTours).toHaveLength(1);
    expect(res.body.data.availableMatchingTours[0].listingId).toBe(activeListingId);
    expect(res.body.data.availableMatchingTours[0].title).toBe("Lisbon Alfama Sunset Walk");
  });

  it("rejects invalid planner inputs (days > 7 or negative budget)", async () => {
    const res = await request(app).post("/api/v1/ai/plan-trip").send({
      destination: "Lisbon",
      days: 10,
      budget: -50,
      travelersCount: 2,
    });

    expect(res.status).toBe(400);
  });
});
