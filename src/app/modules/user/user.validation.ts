import { UserRole, UserStatus, Gender } from "@prisma/client";
import { z } from "zod";

const createAdminValidation = z.object({
  body: z
    .object({
      password: z.string().min(6).max(100),
      admin: z
        .object({
          name: z.string().min(2).max(100),
          email: z.string().email(),
          contactNo: z.string().max(30),
        })
        .strict(),
    })
    .strict(),
});

const createGuideValidation = z.object({
  body: z
    .object({
      password: z.string().min(6).max(100),
      guide: z
        .object({
          name: z.string().min(2).max(100),
          email: z.string().email(),
          contactNo: z.string().max(30),
          bio: z.string().max(2000).optional(),
          address: z.string().max(255).optional(),
        })
        .strict(),
    })
    .strict(),
});

const updateStatusValidation = z.object({
  body: z
    .object({
      status: z.enum([UserStatus.ACTIVE, UserStatus.BLOCKED, UserStatus.DELETED]),
    })
    .strict(),
});

const updateRoleValidation = z.object({
  body: z
    .object({
      role: z.enum([
        UserRole.SUPER_ADMIN,
        UserRole.ADMIN,
        UserRole.GUIDE,
        UserRole.TOURIST,
      ]),
    })
    .strict(),
});

const requestGuideVerificationValidation = z.object({
  body: z
    .object({
      note: z.string().min(10).max(1000),
    })
    .strict(),
});

const verifyGuideValidation = z.object({
  body: z
    .object({
      status: z.enum(["VERIFIED", "REJECTED"]),
      note: z.string().max(1000).optional(),
    })
    .strict(),
});

const updateMyProfileValidation = z.object({
  body: z
    .object({
      name: z.string().min(2).max(100).optional(),
      contactNo: z.string().max(30).optional().nullable(),
      address: z.string().max(255).optional().nullable(),
      bio: z.string().max(2000).optional().nullable(),
      gender: z.enum([Gender.MALE, Gender.FEMALE]).optional().nullable(),
      expertise: z
        .union([z.string(), z.array(z.string())])
        .optional(),
      languagesSpoken: z
        .union([z.string(), z.array(z.string())])
        .optional(),
      dailyRate: z.coerce.number().nonnegative().optional().nullable(),
      travelPreferences: z
        .union([z.string(), z.array(z.string())])
        .optional(),
    })
    .strict(),
});

const updateUserValidation = z.object({
  body: z
    .object({
      name: z.string().min(2).max(100).optional(),
      contactNo: z.string().max(30).optional().nullable(),
      address: z.string().max(255).optional().nullable(),
      role: z
        .enum([
          UserRole.SUPER_ADMIN,
          UserRole.ADMIN,
          UserRole.GUIDE,
          UserRole.TOURIST,
        ])
        .optional(),
      status: z
        .enum([
          UserStatus.ACTIVE,
          UserStatus.INACTIVE,
          UserStatus.DELETED,
          UserStatus.BLOCKED,
        ])
        .optional(),
      isVerified: z.boolean().optional(),
      bio: z.string().max(2000).optional().nullable(),
      gender: z.enum([Gender.MALE, Gender.FEMALE]).optional().nullable(),
      expertise: z.union([z.string(), z.array(z.string())]).optional(),
      languagesSpoken: z.union([z.string(), z.array(z.string())]).optional(),
      dailyRate: z.coerce.number().nonnegative().optional().nullable(),
      travelPreferences: z.union([z.string(), z.array(z.string())]).optional(),
    })
    .strict(),
});

export const UserValidation = {
  createAdminValidation,
  createGuideValidation,
  updateStatusValidation,
  updateRoleValidation,
  updateMyProfileValidation,
  updateUserValidation,
  requestGuideVerificationValidation,
  verifyGuideValidation,
};
