import { rateLimit } from "express-rate-limit";
import envVars from "../../config/env";

const isTest = () => envVars.NODE_ENV === "test";

export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => isTest(),
  message: {
    success: false,
    message: "Too many requests from this IP, please try again later.",
  },
});

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => isTest(),
  message: {
    success: false,
    message: "Too many authentication attempts, please try again later.",
  },
});
