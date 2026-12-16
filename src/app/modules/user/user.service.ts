import { UserRole, UserStatus, Prisma } from "@prisma/client";
import * as bcrypt from "bcryptjs";
import { Request } from "express";
import httpStatus from "http-status";
import envVars from "../../../config/env";
import { fileUploader } from "../../../helpers/fileUploader";
import { prisma } from "../../../shared/prisma";
import { IAuthUser } from "../../interfaces/common";
import { paginationHelper } from "../../../helpers/paginationHelper";
import { userSearchAbleFields } from "./user.constants";
import ApiError from "../../errors/ApiError";

const SAFE_USER_SELECT = {
  id: true,
  email: true,
  name: true,
  role: true,
  status: true,
  isVerified: true,
  photo: true,
  bio: true,
  contactNo: true,
  address: true,
  gender: true,
  expertise: true,
  languagesSpoken: true,
  dailyRate: true,
  travelPreferences: true,
  createdAt: true,
  updatedAt: true,
} as const;

const parseStringArray = (val: unknown): string[] | undefined => {
  if (val === undefined) return undefined;
  if (Array.isArray(val)) return val.map((s) => String(s).trim()).filter(Boolean);
  if (typeof val === "string") {
    return val
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return undefined;
};

// 1. Create Admin (Only by Super Admin)
const createAdmin = async (req: Request) => {
  let profilePhoto = "";
  if (req.file) {
    const uploaded = await fileUploader.uploadToCloudinary(req.file);
    profilePhoto = uploaded?.secure_url || "";
  }

  const hashedPassword = await bcrypt.hash(
    req.body.password,
    Number(envVars.bcrypt.SALT_ROUND)
  );

  return await prisma.user.create({
    data: {
      email: req.body.admin.email,
      password: hashedPassword,
      name: req.body.admin.name,
      contactNo: req.body.admin.contactNo,
      role: UserRole.ADMIN,
      status: UserStatus.ACTIVE,
      isVerified: true,
      photo: profilePhoto,
    },
    select: SAFE_USER_SELECT,
  });
};

// 2. Create Guide (By Admin/Super Admin)
const createGuide = async (req: Request) => {
  let profilePhoto = "";
  if (req.file) {
    const uploaded = await fileUploader.uploadToCloudinary(req.file);
    profilePhoto = uploaded?.secure_url || "";
  }

  const hashedPassword = await bcrypt.hash(
    req.body.password,
    Number(envVars.bcrypt.SALT_ROUND)
  );

  return await prisma.user.create({
    data: {
      email: req.body.guide.email,
      password: hashedPassword,
      name: req.body.guide.name,
      contactNo: req.body.guide.contactNo,
      bio: req.body.guide.bio,
      address: req.body.guide.address,
      role: UserRole.GUIDE,
      status: UserStatus.ACTIVE,
      isVerified: true,
      photo: profilePhoto,
    },
    select: SAFE_USER_SELECT,
  });
};

// 3. Get All Users (Whitelist filter fields)
const getAllUsers = async (params: any, options: any) => {
  const { page, limit, skip } = paginationHelper.calculatePagination(options);
  const { searchTerm, role, status, isVerified } = params;

  const andConditions: Prisma.UserWhereInput[] = [];

  if (searchTerm) {
    andConditions.push({
      OR: userSearchAbleFields.map((field) => ({
        [field]: { contains: String(searchTerm), mode: "insensitive" },
      })),
    });
  }

  if (role && Object.values(UserRole).includes(role)) {
    andConditions.push({ role });
  }
  if (status && Object.values(UserStatus).includes(status)) {
    andConditions.push({ status });
  }
  if (isVerified !== undefined) {
    andConditions.push({
      isVerified: isVerified === true || isVerified === "true",
    });
  }

  const whereConditions: Prisma.UserWhereInput =
    andConditions.length > 0 ? { AND: andConditions } : {};

  const result = await prisma.user.findMany({
    where: whereConditions,
    skip,
    take: limit,
    orderBy: options.sortBy
      ? { [options.sortBy]: options.sortOrder }
      : { createdAt: "desc" },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      status: true,
      isVerified: true,
      photo: true,
    },
  });

  const total = await prisma.user.count({ where: whereConditions });

  return { meta: { page, limit, total }, data: result };
};

// 4. Get Single User
const getSingleUser = async (id: string) => {
  return await prisma.user.findUniqueOrThrow({
    where: { id },
    select: SAFE_USER_SELECT,
  });
};

// Public user view (limited fields)
const getPublicUser = async (id: string) => {
  return await prisma.user.findUniqueOrThrow({
    where: { id, status: UserStatus.ACTIVE },
    select: {
      id: true,
      name: true,
      photo: true,
      bio: true,
      role: true,
      isVerified: true,
      languagesSpoken: true,
      expertise: true,
    },
  });
};

// 5. Get My Profile
const getMyProfile = async (user: IAuthUser) => {
  if (!user?.id) {
    throw new ApiError(httpStatus.UNAUTHORIZED, "Unauthorized!");
  }
  return await prisma.user.findUniqueOrThrow({
    where: { id: user.id, status: UserStatus.ACTIVE },
    select: SAFE_USER_SELECT,
  });
};

// 6. Update My Profile (Strict field whitelisting — no role/status/isVerified/password)
const updateMyProfile = async (user: IAuthUser, req: Request) => {
  if (!user?.id) {
    throw new ApiError(httpStatus.UNAUTHORIZED, "Unauthorized!");
  }
  const userInfo = await prisma.user.findUniqueOrThrow({
    where: { id: user.id, status: UserStatus.ACTIVE },
    select: { id: true },
  });

  let photoUrl: string | undefined;
  if (req.file) {
    const uploaded = await fileUploader.uploadToCloudinary(req.file);
    photoUrl = uploaded?.secure_url;
  }

  const body = req.body || {};
  const data: Prisma.UserUpdateInput = {};

  if (body.name !== undefined) data.name = body.name;
  if (body.contactNo !== undefined) data.contactNo = body.contactNo;
  if (body.address !== undefined) data.address = body.address;
  if (body.bio !== undefined) data.bio = body.bio;
  if (body.gender !== undefined) data.gender = body.gender;
  if (photoUrl !== undefined) data.photo = photoUrl;

  const languagesSpoken = parseStringArray(body.languagesSpoken);
  if (languagesSpoken !== undefined) data.languagesSpoken = languagesSpoken;

  const expertise = parseStringArray(body.expertise);
  if (expertise !== undefined) data.expertise = expertise;

  const travelPreferences = parseStringArray(body.travelPreferences);
  if (travelPreferences !== undefined) data.travelPreferences = travelPreferences;

  if (body.dailyRate !== undefined) {
    data.dailyRate = body.dailyRate === null ? null : Number(body.dailyRate);
  }

  return await prisma.user.update({
    where: { id: userInfo.id },
    data,
    select: SAFE_USER_SELECT,
  });
};

// 7. Update User (by Admin/Super Admin)
const updateUser = async (
  id: string,
  req: Request,
  currentUser: IAuthUser
) => {
  const targetUser = await prisma.user.findUniqueOrThrow({
    where: { id },
    select: { id: true, role: true },
  });

  if (
    currentUser?.role === UserRole.ADMIN &&
    (targetUser.role === UserRole.SUPER_ADMIN ||
      req.body?.role === UserRole.SUPER_ADMIN)
  ) {
    throw new ApiError(
      httpStatus.FORBIDDEN,
      "Admins cannot modify Super Admins or assign Super Admin role!"
    );
  }

  let photoUrl: string | undefined;
  if (req.file) {
    const uploaded = await fileUploader.uploadToCloudinary(req.file);
    photoUrl = uploaded?.secure_url;
  }

  const body = req.body || {};
  const data: Prisma.UserUpdateInput = {};

  if (body.name !== undefined) data.name = body.name;
  if (body.contactNo !== undefined) data.contactNo = body.contactNo;
  if (body.address !== undefined) data.address = body.address;
  if (body.bio !== undefined) data.bio = body.bio;
  if (body.gender !== undefined) data.gender = body.gender;
  if (body.role !== undefined) data.role = body.role;
  if (body.status !== undefined) data.status = body.status;
  if (body.isVerified !== undefined) data.isVerified = body.isVerified;
  if (photoUrl !== undefined) data.photo = photoUrl;

  const languagesSpoken = parseStringArray(body.languagesSpoken);
  if (languagesSpoken !== undefined) data.languagesSpoken = languagesSpoken;

  const expertise = parseStringArray(body.expertise);
  if (expertise !== undefined) data.expertise = expertise;

  const travelPreferences = parseStringArray(body.travelPreferences);
  if (travelPreferences !== undefined) data.travelPreferences = travelPreferences;

  if (body.dailyRate !== undefined) {
    data.dailyRate = body.dailyRate === null ? null : Number(body.dailyRate);
  }

  return await prisma.user.update({
    where: { id },
    data,
    select: SAFE_USER_SELECT,
  });
};

// 8. Change User Status (With Security Check + Session Invalidation)
const changeUserStatus = async (
  id: string,
  status: UserStatus,
  currentUser: IAuthUser
) => {
  const userData = await prisma.user.findUniqueOrThrow({
    where: { id },
    select: { id: true, role: true },
  });

  if (
    currentUser?.role === UserRole.ADMIN &&
    userData.role === UserRole.SUPER_ADMIN
  ) {
    throw new ApiError(
      httpStatus.FORBIDDEN,
      "Admins cannot change status of Super Admins!"
    );
  }

  const [updated] = await prisma.$transaction([
    prisma.user.update({
      where: { id },
      data: {
        status,
        ...(status !== UserStatus.ACTIVE
          ? { tokenVersion: { increment: 1 } }
          : {}),
      },
      select: SAFE_USER_SELECT,
    }),
    ...(status !== UserStatus.ACTIVE
      ? [
          prisma.refreshToken.updateMany({
            where: { userId: id, revokedAt: null },
            data: { revokedAt: new Date() },
          }),
        ]
      : []),
    prisma.auditLog.create({
      data: {
        actorId: currentUser?.id ?? null,
        action: "USER_STATUS_CHANGED",
        entityType: "User",
        entityId: id,
        metadata: { status },
      },
    }),
  ]);

  return updated;
};

// 9. Change User Role (With Security Check + Session Invalidation)
const changeUserRole = async (
  id: string,
  role: UserRole,
  currentUser: IAuthUser
) => {
  const userData = await prisma.user.findUniqueOrThrow({
    where: { id },
    select: { id: true, role: true },
  });

  if (
    currentUser?.role === UserRole.ADMIN &&
    (userData.role === UserRole.SUPER_ADMIN || role === UserRole.SUPER_ADMIN)
  ) {
    throw new ApiError(
      httpStatus.FORBIDDEN,
      "Admins cannot modify Super Admins or assign Super Admin role!"
    );
  }

  const [updated] = await prisma.$transaction([
    prisma.user.update({
      where: { id },
      data: { role, tokenVersion: { increment: 1 } },
      select: SAFE_USER_SELECT,
    }),
    prisma.refreshToken.updateMany({
      where: { userId: id, revokedAt: null },
      data: { revokedAt: new Date() },
    }),
    prisma.auditLog.create({
      data: {
        actorId: currentUser?.id ?? null,
        action: "USER_ROLE_CHANGED",
        entityType: "User",
        entityId: id,
        metadata: { previousRole: userData.role, newRole: role },
      },
    }),
  ]);

  return updated;
};

// 10. Soft Delete User
const softDeleteUser = async (id: string, currentUser?: IAuthUser) => {
  const userData = await prisma.user.findUniqueOrThrow({
    where: { id },
    select: { id: true, role: true },
  });

  if (
    currentUser?.role === UserRole.ADMIN &&
    userData.role === UserRole.SUPER_ADMIN
  ) {
    throw new ApiError(
      httpStatus.FORBIDDEN,
      "Admins cannot delete Super Admins!"
    );
  }

  const [updated] = await prisma.$transaction([
    prisma.user.update({
      where: { id },
      data: {
        status: UserStatus.DELETED,
        tokenVersion: { increment: 1 },
      },
      select: SAFE_USER_SELECT,
    }),
    prisma.refreshToken.updateMany({
      where: { userId: id, revokedAt: null },
      data: { revokedAt: new Date() },
    }),
  ]);

  return updated;
};

// 11. Hard Delete User
const hardDeleteUser = async (id: string, currentUser?: IAuthUser) => {
  const userData = await prisma.user.findUniqueOrThrow({
    where: { id },
    select: { id: true, role: true },
  });

  if (
    currentUser?.role === UserRole.ADMIN &&
    userData.role === UserRole.SUPER_ADMIN
  ) {
    throw new ApiError(
      httpStatus.FORBIDDEN,
      "Admins cannot delete Super Admins!"
    );
  }

  return await prisma.user.delete({
    where: { id },
    select: { id: true, email: true },
  });
};

export const UserService = {
  createAdmin,
  createGuide,
  getAllUsers,
  getSingleUser,
  getPublicUser,
  getMyProfile,
  updateMyProfile,
  updateUser,
  changeUserStatus,
  changeUserRole,
  softDeleteUser,
  hardDeleteUser,
};
