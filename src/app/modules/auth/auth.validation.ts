import { z } from "zod";

const loginValidation = z.object({
  body: z
    .object({
      email: z.string({ error: "Email is required" }).email(),
      password: z.string({ error: "Password is required" }).min(1),
    })
    .strict(),
});

const registerValidation = z.object({
  body: z
    .object({
      name: z.string({ error: "Name is required" }).min(2).max(100),
      email: z.string({ error: "Email is required" }).email(),
      password: z.string({ error: "Password is required" }).min(6).max(100),
      contactNo: z.string().max(30).optional(),
      address: z.string().max(255).optional(),
      role: z.enum(["TOURIST", "GUIDE"]).default("TOURIST"),
      expertise: z.union([z.string(), z.array(z.string())]).optional(),
      dailyRate: z.coerce.number().nonnegative().optional().nullable(),
      languagesSpoken: z.union([z.string(), z.array(z.string())]).optional(),
      bio: z.string().max(2000).optional(),
    })
    .strict(),
});

const refreshTokenValidation = z.object({
  cookies: z
    .object({
      refreshToken: z.string().optional(),
    })
    .optional(),
});

const changePasswordValidation = z.object({
  body: z
    .object({
      oldPassword: z.string({ error: "Old Password is required" }).min(1),
      newPassword: z
        .string({ error: "New Password is required" })
        .min(6)
        .max(100),
    })
    .strict(),
});

const verifyEmailValidation = z.object({
  body: z
    .object({
      token: z.string({ error: "Verification token is required" }).min(10),
    })
    .strict(),
});

const forgotPasswordValidation = z.object({
  body: z
    .object({
      email: z.string({ error: "Email is required" }).email(),
    })
    .strict(),
});

const resetPasswordValidation = z.object({
  body: z
    .object({
      password: z
        .string({ error: "Password is required" })
        .min(6)
        .max(100),
      token: z.string().min(10).optional(),
    })
    .strict(),
});

export const AuthValidation = {
  loginValidation,
  registerValidation,
  refreshTokenValidation,
  changePasswordValidation,
  verifyEmailValidation,
  forgotPasswordValidation,
  resetPasswordValidation,
};
