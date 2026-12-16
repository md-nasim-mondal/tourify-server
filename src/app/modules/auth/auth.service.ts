import {
  UserRole,
  UserStatus,
  VerificationTokenType,
} from "@prisma/client";
import * as bcrypt from "bcryptjs";
import crypto from "crypto";
import httpStatus from "http-status";
import { Secret } from "jsonwebtoken";
import envVars from "../../../config/env";
import { jwtHelpers } from "../../../helpers/jwtHelpers";
import { prisma } from "../../../shared/prisma";
import ApiError from "../../errors/ApiError";
import emailSender from "../../utils/emailSender";

const hashToken = (rawToken: string) =>
  crypto.createHash("sha256").update(rawToken).digest("hex");

const generateOpaqueToken = () => crypto.randomBytes(32).toString("hex");

const parseList = (val?: string | string[] | null): string[] => {
  if (!val) return [];
  if (Array.isArray(val)) return val.map((v) => v.trim()).filter(Boolean);
  return val
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean);
};

// 1. Register Tourist or Guide (With single-use Email Verification token)
const registerUser = async (payload: any) => {
  const isExist = await prisma.user.findUnique({
    where: { email: payload.email },
    select: { id: true },
  });

  if (isExist) {
    throw new ApiError(httpStatus.CONFLICT, "Email already exists!");
  }

  const hashedPassword = await bcrypt.hash(
    payload.password,
    Number(envVars.bcrypt.SALT_ROUND)
  );

  // Strictly enforce TOURIST or GUIDE on public signup
  const safeRole =
    payload.role === UserRole.GUIDE ? UserRole.GUIDE : UserRole.TOURIST;

  const userData: any = {
    email: payload.email,
    password: hashedPassword,
    name: payload.name,
    role: safeRole,
    status: UserStatus.ACTIVE,
    isVerified: false,
    contactNo: payload.contactNo ?? null,
    address: payload.address ?? null,
  };

  if (safeRole === UserRole.GUIDE) {
    userData.expertise = parseList(payload.expertise);
    userData.languagesSpoken = parseList(payload.languagesSpoken);
    userData.dailyRate =
      payload.dailyRate !== undefined && payload.dailyRate !== null
        ? Number(payload.dailyRate)
        : null;
    userData.bio = payload.bio ?? null;
  }

  const rawVerifyToken = generateOpaqueToken();
  const tokenHash = hashToken(rawVerifyToken);
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

  const newUser = await prisma.$transaction(async (tx) => {
    const created = await tx.user.create({
      data: userData,
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
      },
    });

    await tx.verificationToken.create({
      data: {
        tokenHash,
        userId: created.id,
        type: VerificationTokenType.EMAIL_VERIFY,
        expiresAt,
      },
    });

    return created;
  });

  const verifyLink = `${envVars.CLIENT_URL}/verify-email?token=${rawVerifyToken}`;
  try {
    await emailSender(
      newUser.email,
      `
      <div style="font-family: Arial, sans-serif; padding: 20px;">
        <h2>Welcome to Tourify, ${newUser.name}!</h2>
        <p>Please verify your email address to start your journey.</p>
        <a href="${verifyLink}" style="margin-top: 20px; padding: 10px 20px; background-color: #0F766E; color: white; text-decoration: none; border-radius: 5px;">Verify Email</a>
      </div>
      `
    );
  } catch (error: any) {
    await prisma.user.delete({ where: { id: newUser.id } });
    throw new ApiError(
      httpStatus.INTERNAL_SERVER_ERROR,
      `Failed to send verification email: ${error.message || "Unknown error"}`
    );
  }

  return {
    id: newUser.id,
    email: newUser.email,
    message: "Registration successful. Please check your email to verify.",
  };
};

// 2. Verify Email (Single-use hashed token)
const verifyEmail = async (rawToken: string) => {
  const tokenHash = hashToken(rawToken);
  const record = await prisma.verificationToken.findUnique({
    where: { tokenHash },
    include: { user: { select: { id: true, isVerified: true } } },
  });

  if (
    !record ||
    record.type !== VerificationTokenType.EMAIL_VERIFY ||
    record.usedAt !== null ||
    record.expiresAt < new Date()
  ) {
    throw new ApiError(httpStatus.FORBIDDEN, "Invalid or Expired Token!");
  }

  if (record.user.isVerified) {
    throw new ApiError(httpStatus.BAD_REQUEST, "User already verified!");
  }

  await prisma.$transaction([
    prisma.verificationToken.update({
      where: { id: record.id },
      data: { usedAt: new Date() },
    }),
    prisma.user.update({
      where: { id: record.userId },
      data: { isVerified: true },
    }),
  ]);

  return { message: "Email verified successfully!" };
};

// 3. Login User
const loginUser = async (payload: { email: string; password: string }) => {
  const userData = await prisma.user.findUnique({
    where: { email: payload.email },
  });

  if (!userData || userData.status !== UserStatus.ACTIVE) {
    throw new ApiError(httpStatus.UNAUTHORIZED, "Invalid email or password!");
  }

  if (!userData.isVerified) {
    throw new ApiError(httpStatus.FORBIDDEN, "Please verify your email first!");
  }

  const isCorrectPassword = await bcrypt.compare(
    payload.password,
    userData.password || ""
  );

  if (!isCorrectPassword) {
    throw new ApiError(httpStatus.UNAUTHORIZED, "Invalid email or password!");
  }

  const jwtPayload = {
    id: userData.id,
    email: userData.email,
    role: userData.role,
    name: userData.name,
    tv: userData.tokenVersion,
  };

  const accessToken = jwtHelpers.generateToken(
    jwtPayload,
    envVars.jwt.JWT_SECRET as Secret,
    envVars.jwt.ACCESS_TOKEN_EXPIRES_IN
  );

  const refreshToken = jwtHelpers.generateToken(
    { ...jwtPayload, jti: crypto.randomUUID() },
    envVars.jwt.REFRESH_TOKEN_SECRET as Secret,
    envVars.jwt.REFRESH_TOKEN_EXPIRES_IN
  );

  await prisma.refreshToken.create({
    data: {
      tokenHash: hashToken(refreshToken),
      userId: userData.id,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    },
  });

  return {
    accessToken,
    refreshToken,
    needPasswordChange: userData.needPasswordChange,
  };
};

// 4. Rotate Refresh Token (with reuse detection)
const refreshToken = async (rawToken?: string) => {
  if (!rawToken) {
    throw new ApiError(httpStatus.UNAUTHORIZED, "Refresh token is required");
  }

  let decodedData: any;
  try {
    decodedData = jwtHelpers.verifyToken(
      rawToken,
      envVars.jwt.REFRESH_TOKEN_SECRET as Secret
    );
  } catch {
    throw new ApiError(httpStatus.FORBIDDEN, "Invalid Refresh Token");
  }

  const tokenHash = hashToken(rawToken);
  const stored = await prisma.refreshToken.findUnique({
    where: { tokenHash },
    include: {
      user: {
        select: {
          id: true,
          email: true,
          role: true,
          name: true,
          status: true,
          tokenVersion: true,
        },
      },
    },
  });

  if (!stored) {
    throw new ApiError(httpStatus.FORBIDDEN, "Invalid Refresh Token");
  }

  // Reuse detection: if a previously rotated/revoked token is replayed, revoke all sessions for this user
  if (stored.revokedAt !== null) {
    await prisma.refreshToken.updateMany({
      where: { userId: stored.userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    throw new ApiError(
      httpStatus.FORBIDDEN,
      "Refresh token reuse detected. Please login again."
    );
  }

  if (
    stored.expiresAt < new Date() ||
    stored.user.status !== UserStatus.ACTIVE ||
    (typeof decodedData.tv === "number" &&
      stored.user.tokenVersion !== decodedData.tv)
  ) {
    throw new ApiError(httpStatus.FORBIDDEN, "Refresh token expired or invalid");
  }

  const jwtPayload = {
    id: stored.user.id,
    email: stored.user.email,
    role: stored.user.role,
    name: stored.user.name,
    tv: stored.user.tokenVersion,
  };

  const newAccessToken = jwtHelpers.generateToken(
    jwtPayload,
    envVars.jwt.JWT_SECRET as Secret,
    envVars.jwt.ACCESS_TOKEN_EXPIRES_IN
  );

  const newRefreshToken = jwtHelpers.generateToken(
    { ...jwtPayload, jti: crypto.randomUUID() },
    envVars.jwt.REFRESH_TOKEN_SECRET as Secret,
    envVars.jwt.REFRESH_TOKEN_EXPIRES_IN
  );

  await prisma.$transaction([
    prisma.refreshToken.update({
      where: { id: stored.id },
      data: { revokedAt: new Date() },
    }),
    prisma.refreshToken.create({
      data: {
        tokenHash: hashToken(newRefreshToken),
        userId: stored.user.id,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    }),
  ]);

  return {
    accessToken: newAccessToken,
    refreshToken: newRefreshToken,
  };
};

// 5. Logout (Revoke refresh token)
const logoutUser = async (rawToken?: string, userId?: string) => {
  if (rawToken) {
    await prisma.refreshToken.updateMany({
      where: { tokenHash: hashToken(rawToken), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  } else if (userId) {
    await prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
  return { message: "Logged out successfully!" };
};

// 6. Change Password (invalidates all existing sessions)
const changePassword = async (user: any, payload: any) => {
  const userData = await prisma.user.findUniqueOrThrow({
    where: { id: user.id, status: UserStatus.ACTIVE },
  });

  const isCorrectPassword = await bcrypt.compare(
    payload.oldPassword,
    userData.password || ""
  );

  if (!isCorrectPassword) {
    throw new ApiError(httpStatus.BAD_REQUEST, "Incorrect old password!");
  }

  const hashedPassword = await bcrypt.hash(
    payload.newPassword,
    Number(envVars.bcrypt.SALT_ROUND)
  );

  await prisma.$transaction([
    prisma.user.update({
      where: { id: userData.id },
      data: {
        password: hashedPassword,
        needPasswordChange: false,
        tokenVersion: { increment: 1 },
      },
    }),
    prisma.refreshToken.updateMany({
      where: { userId: userData.id, revokedAt: null },
      data: { revokedAt: new Date() },
    }),
  ]);

  return { message: "Password changed successfully!" };
};

// 7. Forgot Password (non-enumerating, single-use hashed token)
const forgotPassword = async (payload: { email: string }) => {
  const userData = await prisma.user.findUnique({
    where: { email: payload.email },
    select: { id: true, email: true, name: true, status: true },
  });

  if (!userData || userData.status !== UserStatus.ACTIVE) {
    return;
  }

  const rawResetToken = generateOpaqueToken();
  const tokenHash = hashToken(rawResetToken);
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

  await prisma.$transaction([
    prisma.verificationToken.updateMany({
      where: {
        userId: userData.id,
        type: VerificationTokenType.PASSWORD_RESET,
        usedAt: null,
      },
      data: { usedAt: new Date() },
    }),
    prisma.verificationToken.create({
      data: {
        tokenHash,
        userId: userData.id,
        type: VerificationTokenType.PASSWORD_RESET,
        expiresAt,
      },
    }),
  ]);

  const resetPassLink = `${envVars.CLIENT_URL}/reset-password?token=${rawResetToken}`;

  await emailSender(
    userData.email,
    `
    <div>
        <p>Dear ${userData.name},</p>
        <p>Click below to reset your password (expires in 15 minutes):</p>
        <a href="${resetPassLink}">Reset Password</a>
    </div>
    `,
    "Tourify - Reset Your Password"
  );
};

// 8. Reset Password (single-use token + invalidates all sessions)
const resetPassword = async (
  rawToken: string,
  payload: { password: string }
) => {
  if (!rawToken) {
    throw new ApiError(httpStatus.FORBIDDEN, "Expired or Invalid Token");
  }

  const cleanToken = rawToken.startsWith("Bearer ")
    ? rawToken.slice(7).trim()
    : rawToken.trim();
  const tokenHash = hashToken(cleanToken);

  const record = await prisma.verificationToken.findUnique({
    where: { tokenHash },
  });

  if (
    !record ||
    record.type !== VerificationTokenType.PASSWORD_RESET ||
    record.usedAt !== null ||
    record.expiresAt < new Date()
  ) {
    throw new ApiError(httpStatus.FORBIDDEN, "Expired or Invalid Token");
  }

  const hashedPassword = await bcrypt.hash(
    payload.password,
    Number(envVars.bcrypt.SALT_ROUND)
  );

  await prisma.$transaction([
    prisma.verificationToken.update({
      where: { id: record.id },
      data: { usedAt: new Date() },
    }),
    prisma.user.update({
      where: { id: record.userId },
      data: {
        password: hashedPassword,
        needPasswordChange: false,
        tokenVersion: { increment: 1 },
      },
    }),
    prisma.refreshToken.updateMany({
      where: { userId: record.userId, revokedAt: null },
      data: { revokedAt: new Date() },
    }),
  ]);
};

export const AuthService = {
  registerUser,
  verifyEmail,
  loginUser,
  refreshToken,
  logoutUser,
  changePassword,
  forgotPassword,
  resetPassword,
};
