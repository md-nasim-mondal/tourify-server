import { beforeAll, afterAll, describe, it, expect } from "vitest";
import request from "supertest";
import * as bcrypt from "bcryptjs";
import { ListingStatus, UserRole, UserStatus } from "@prisma/client";
import app from "../src/app";
import { prisma } from "../src/shared/prisma";

describe("Milestone 2: Real Marketplace, Destinations, Wishlist, Guide Verification & Moderation", () => {
  let adminToken: string;
  let guideToken: string;
  let touristToken: string;
  let guideId: string;
  let activeListingId: string;

  beforeAll(async () => {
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
        email: "m2-admin@tourify.test",
        password: hash,
        name: "M2 Admin",
        role: UserRole.ADMIN,
        status: UserStatus.ACTIVE,
        isVerified: true,
      },
    });

    const guide = await prisma.user.create({
      data: {
        email: "m2-guide@tourify.test",
        password: hash,
        name: "M2 Guide",
        role: UserRole.GUIDE,
        status: UserStatus.ACTIVE,
        isVerified: true,
        expertise: ["Food", "History"],
        languagesSpoken: ["English"],
      },
    });
    guideId = guide.id;

    await prisma.user.create({
      data: {
        email: "m2-tourist@tourify.test",
        password: hash,
        name: "M2 Tourist",
        role: UserRole.TOURIST,
        status: UserStatus.ACTIVE,
        isVerified: true,
      },
    });

    const dest = await prisma.destination.create({
      data: {
        name: "Kyoto",
        slug: "kyoto",
        country: "Japan",
        description: "Historic shrines and artisan streets.",
        coverImage: "https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e",
        latitude: 35.0116,
        longitude: 135.7681,
      },
    });

    const active = await prisma.listing.create({
      data: {
        title: "Kyoto Tea & History",
        description: "Walk historic streets and taste ceremonial tea.",
        location: "Kyoto, Japan",
        latitude: 35.0116,
        longitude: 135.7681,
        price: 80,
        maxGroupSize: 6,
        category: "Food, History",
        categories: ["Food", "History"],
        languages: ["English"],
        guideId,
        destinationId: dest.id,
        status: ListingStatus.ACTIVE,
      },
    });
    activeListingId = active.id;

    await prisma.listing.create({
      data: {
        title: "Blocked Spam Listing",
        description: "Should never appear in public search.",
        location: "Kyoto, Japan",
        price: 10,
        maxGroupSize: 2,
        category: "Food",
        categories: ["Food"],
        guideId,
        status: ListingStatus.BLOCKED,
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

    adminToken = await login("m2-admin@tourify.test");
    guideToken = await login("m2-guide@tourify.test");
    touristToken = await login("m2-tourist@tourify.test");
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("lists destinations with live active tour counts and fetches by slug", async () => {
    const res = await request(app).get("/api/v1/destinations");
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].activeToursCount).toBe(1);

    const slugRes = await request(app).get("/api/v1/destinations/kyoto");
    expect(slugRes.status).toBe(200);
    expect(slugRes.body.data.listings).toHaveLength(1);
  });

  it("excludes BLOCKED listings from public search & map-data and supports multi-category filtering", async () => {
    const listRes = await request(app).get(
      "/api/v1/listings?category=History&location=kyoto"
    );
    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toHaveLength(1);
    expect(listRes.body.data[0].id).toBe(activeListingId);

    const mapRes = await request(app).get("/api/v1/listings/map-data");
    expect(mapRes.status).toBe(200);
    expect(mapRes.body.data).toHaveLength(1);
    expect(mapRes.body.data[0].latitude).toBeCloseTo(35.0116);
  });

  it("returns real public guide profiles and supports guide verification workflow", async () => {
    const guidesRes = await request(app).get("/api/v1/users/guides");
    expect(guidesRes.status).toBe(200);
    expect(guidesRes.body.data).toHaveLength(1);

    const reqVerify = await request(app)
      .patch("/api/v1/users/request-guide-verification")
      .set("Authorization", `Bearer ${guideToken}`)
      .send({ note: "Licensed Kyoto walking guide #KY-4421" });
    expect(reqVerify.status).toBe(200);
    expect(reqVerify.body.data.guideVerificationStatus).toBe("PENDING");

    const adminVerify = await request(app)
      .patch(`/api/v1/users/${guideId}/verify-guide`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ status: "VERIFIED", note: "License confirmed" });
    expect(adminVerify.status).toBe(200);
    expect(adminVerify.body.data.guideVerificationStatus).toBe("VERIFIED");

    const pubProfile = await request(app).get(
      `/api/v1/users/public/${guideId}`
    );
    expect(pubProfile.status).toBe(200);
    expect(pubProfile.body.data.guideVerificationStatus).toBe("VERIFIED");
    expect(pubProfile.body.data.listings).toHaveLength(1);
  });

  it("toggles and lists wishlist items for authenticated traveler", async () => {
    const addRes = await request(app)
      .post(`/api/v1/wishlists/${activeListingId}/toggle`)
      .set("Authorization", `Bearer ${touristToken}`);
    expect(addRes.status).toBe(201);
    expect(addRes.body.data.saved).toBe(true);

    const listRes = await request(app)
      .get("/api/v1/wishlists")
      .set("Authorization", `Bearer ${touristToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toHaveLength(1);

    const removeRes = await request(app)
      .post(`/api/v1/wishlists/${activeListingId}/toggle`)
      .set("Authorization", `Bearer ${touristToken}`);
    expect(removeRes.status).toBe(200);
    expect(removeRes.body.data.saved).toBe(false);
  });
});
