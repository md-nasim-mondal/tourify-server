import express from "express";
import { UserRole } from "@prisma/client";
import { AuthController } from "./auth.controller";
import validateRequest from "../../middlewares/validateRequest";
import { AuthValidation } from "./auth.validation";
import auth from "../../middlewares/auth";
import { authLimiter } from "../../middlewares/rateLimiter";

const router = express.Router();

router.post(
  "/register",
  authLimiter,
  validateRequest(AuthValidation.registerValidation),
  AuthController.registerUser
);

router.post(
  "/verify-email",
  authLimiter,
  validateRequest(AuthValidation.verifyEmailValidation),
  AuthController.verifyEmail
);

router.post(
  "/login",
  authLimiter,
  validateRequest(AuthValidation.loginValidation),
  AuthController.loginUser
);

router.post(
  "/refresh-token",
  validateRequest(AuthValidation.refreshTokenValidation),
  AuthController.refreshToken
);

router.post("/logout", AuthController.logoutUser);

router.post(
  "/change-password",
  auth(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.GUIDE, UserRole.TOURIST),
  validateRequest(AuthValidation.changePasswordValidation),
  AuthController.changePassword
);

router.post(
  "/forgot-password",
  authLimiter,
  validateRequest(AuthValidation.forgotPasswordValidation),
  AuthController.forgotPassword
);

router.post(
  "/reset-password",
  authLimiter,
  validateRequest(AuthValidation.resetPasswordValidation),
  AuthController.resetPassword
);

export const AuthRoutes = router;
