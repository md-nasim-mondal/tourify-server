import { CookieOptions, Request, Response } from "express";
import httpStatus from "http-status";
import catchAsync from "../../../shared/catchAsync";
import sendResponse from "../../../shared/sendResponse";
import envVars from "../../../config/env";
import { AuthService } from "./auth.service";

const buildCookieOptions = (maxAgeMs: number): CookieOptions => {
  const isProd = envVars.NODE_ENV === "production";
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? "none" : "lax",
    path: "/",
    maxAge: maxAgeMs,
  };
};

const registerUser = catchAsync(async (req: Request, res: Response) => {
  const result = await AuthService.registerUser(req.body);
  sendResponse(res, {
    statusCode: httpStatus.CREATED,
    success: true,
    message:
      "User registered successfully! Please check email for verification.",
    data: result,
  });
});

const verifyEmail = catchAsync(async (req: Request, res: Response) => {
  const result = await AuthService.verifyEmail(req.body.token);
  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "Email verified successfully!",
    data: result,
  });
});

const loginUser = catchAsync(async (req: Request, res: Response) => {
  const result = await AuthService.loginUser(req.body);
  const { refreshToken, accessToken, needPasswordChange } = result;

  res.cookie(
    "refreshToken",
    refreshToken,
    buildCookieOptions(7 * 24 * 60 * 60 * 1000)
  );
  res.cookie(
    "accessToken",
    accessToken,
    buildCookieOptions(15 * 60 * 1000)
  );

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "User logged in successfully!",
    data: { needPasswordChange },
  });
});

const refreshToken = catchAsync(async (req: Request, res: Response) => {
  const rawRefresh =
    req.cookies?.refreshToken ||
    (req.headers.authorization?.startsWith("Bearer ")
      ? req.headers.authorization.slice(7).trim()
      : undefined);

  const result = await AuthService.refreshToken(rawRefresh);

  res.cookie(
    "refreshToken",
    result.refreshToken,
    buildCookieOptions(7 * 24 * 60 * 60 * 1000)
  );
  res.cookie(
    "accessToken",
    result.accessToken,
    buildCookieOptions(15 * 60 * 1000)
  );

  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "Access token refreshed!",
    data: { accessToken: result.accessToken },
  });
});

const logoutUser = catchAsync(
  async (req: Request & { user?: any }, res: Response) => {
    const rawRefresh = req.cookies?.refreshToken;
    await AuthService.logoutUser(rawRefresh, req.user?.id);

    const isProd = envVars.NODE_ENV === "production";
    const clearOpts: CookieOptions = {
      httpOnly: true,
      secure: isProd,
      sameSite: isProd ? "none" : "lax",
      path: "/",
    };

    res.clearCookie("accessToken", clearOpts);
    res.clearCookie("refreshToken", clearOpts);

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Logged out successfully!",
      data: null,
    });
  }
);

const changePassword = catchAsync(
  async (req: Request & { user?: any }, res: Response) => {
    const result = await AuthService.changePassword(req.user, req.body);
    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Password changed successfully!",
      data: result,
    });
  }
);

const forgotPassword = catchAsync(async (req: Request, res: Response) => {
  await AuthService.forgotPassword(req.body);
  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message:
      "If an account with that email exists, a reset link has been sent.",
    data: null,
  });
});

const resetPassword = catchAsync(async (req: Request, res: Response) => {
  const token =
    (req.body?.token as string) || req.headers.authorization || "";
  await AuthService.resetPassword(token, { password: req.body.password });
  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: "Password reset successfully!",
    data: null,
  });
});

export const AuthController = {
  registerUser,
  verifyEmail,
  loginUser,
  refreshToken,
  logoutUser,
  changePassword,
  forgotPassword,
  resetPassword,
};
