import express from "express";
import { UserRoutes } from "../modules/user/user.route";
import { AuthRoutes } from "../modules/auth/auth.route";
import { ListingRoutes } from "../modules/listing/listing.route";
import { BookingRoutes } from "../modules/booking/booking.route";
import { ReviewRoutes } from "../modules/review/review.route";
import { MetaRoutes } from "../modules/meta/meta.route";
import { PaymentRoutes } from "../modules/payment/payment.route";
import { AvailabilityRoutes } from "../modules/availability/availability.route";
import { BadgeRoutes } from "../modules/badge/badge.route";
import { DestinationRoutes } from "../modules/destination/destination.route";
import { WishlistRoutes } from "../modules/wishlist/wishlist.route";
import { SupportRoutes } from "../modules/support/support.route";
import { AiRoutes } from "../modules/ai/ai.route";

const router = express.Router();

const moduleRoutes = [
  { path: "/auth", route: AuthRoutes },
  { path: "/users", route: UserRoutes },
  { path: "/listings", route: ListingRoutes },
  { path: "/destinations", route: DestinationRoutes },
  { path: "/wishlists", route: WishlistRoutes },
  { path: "/bookings", route: BookingRoutes },
  { path: "/payments", route: PaymentRoutes },
  { path: "/reviews", route: ReviewRoutes },
  { path: "/meta", route: MetaRoutes },
  { path: "/availabilities", route: AvailabilityRoutes },
  { path: "/badges", route: BadgeRoutes },
  { path: "/support", route: SupportRoutes },
  { path: "/ai", route: AiRoutes },
];

moduleRoutes.forEach((route) => router.use(route.path, route.route));

export default router;
