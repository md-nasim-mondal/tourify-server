export const openApiSpec = {
  openapi: "3.0.3",
  info: {
    title: "Tourify API",
    version: "2.0.0",
    description:
      "Tourify Travel Marketplace & Grounded Trip Planning API — authentication, destinations, listings, atomic bookings, Stripe Checkout webhooks, payouts, refunds, and grounded itinerary planning.",
  },
  servers: [{ url: "/api/v1", description: "API v1" }],
  paths: {
    "/health": {
      get: {
        summary: "Health check",
        responses: { "200": { description: "Service is healthy" } },
      },
    },
    "/auth/register": {
      post: {
        summary: "Register a tourist or guide account",
        responses: { "201": { description: "User registered" } },
      },
    },
    "/auth/login": {
      post: {
        summary: "Authenticate and issue access + rotating refresh cookies",
        responses: { "200": { description: "Authenticated" } },
      },
    },
    "/auth/refresh-token": {
      post: {
        summary: "Rotate refresh token and issue new access token",
        responses: { "200": { description: "Token rotated" } },
      },
    },
    "/auth/logout": {
      post: {
        summary: "Revoke refresh token and clear cookies",
        responses: { "200": { description: "Logged out" } },
      },
    },
    "/destinations": {
      get: {
        summary: "List active curated destinations with tour counts",
        responses: { "200": { description: "Destination list" } },
      },
    },
    "/destinations/{slug}": {
      get: {
        summary: "Get destination details and active tours",
        responses: { "200": { description: "Destination detail" } },
      },
    },
    "/listings": {
      get: {
        summary: "Search, filter, and paginate active tours",
        responses: { "200": { description: "Paginated listings" } },
      },
      post: {
        summary: "Create a new tour listing (GUIDE)",
        responses: { "201": { description: "Listing created" } },
      },
    },
    "/listings/{id}": {
      get: {
        summary: "Get single tour details with guide and reviews",
        responses: { "200": { description: "Listing detail" } },
      },
    },
    "/bookings": {
      post: {
        summary: "Atomically reserve spots with PostgreSQL row locking & 15-min hold",
        responses: { "201": { description: "Booking hold created" } },
      },
    },
    "/bookings/{id}/status": {
      patch: {
        summary: "Update booking status (confirm, complete, cancel)",
        responses: { "200": { description: "Status updated" } },
      },
    },
    "/payments/stripe/initiate": {
      post: {
        summary: "Create Stripe Checkout Session using server-calculated booking total",
        responses: { "200": { description: "Checkout URL returned" } },
      },
    },
    "/payments/stripe/webhook": {
      post: {
        summary: "Verify Stripe webhook signature and idempotently process payment events",
        responses: { "200": { description: "Webhook processed" } },
      },
    },
    "/payments/stripe/session/{sessionId}": {
      get: {
        summary: "Read-only session payment status for authenticated booking owner",
        responses: { "200": { description: "Payment status" } },
      },
    },
    "/payments/{paymentId}/refund": {
      post: {
        summary: "Issue Stripe refund and mark payment/booking cancelled (ADMIN/SUPER_ADMIN)",
        responses: { "200": { description: "Refund processed" } },
      },
    },
    "/wishlist": {
      get: { summary: "List saved tours for current user" },
      post: { summary: "Add tour to wishlist" },
    },
    "/availabilities/my-availability": {
      get: { summary: "List availability slots/blocks for authenticated guide" },
    },
    "/meta/audit-logs": {
      get: { summary: "List administrative audit log events (ADMIN/SUPER_ADMIN)" },
    },
    "/ai/plan-trip": {
      post: {
        summary: "Generate editable day-by-day itinerary strictly grounded in active DB tours",
        responses: { "200": { description: "Grounded itinerary generated" } },
      },
    },
  },
};
