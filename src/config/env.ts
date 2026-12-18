import dotenv from "dotenv";
import path from "path";
import { z } from "zod";

dotenv.config({ path: path.join(process.cwd(), ".env") });

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  PORT: z.string().default("5000"),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  DIRECT_URL: z.string().optional(),
  CLIENT_URL: z.string().default("http://localhost:3000"),
  SERVER_URL: z.string().optional(),

  JWT_SECRET: z.string().min(16, "JWT_SECRET must be at least 16 characters"),
  ACCESS_TOKEN_EXPIRES_IN: z.string().default("15m"),
  REFRESH_TOKEN_SECRET: z
    .string()
    .min(16, "REFRESH_TOKEN_SECRET must be at least 16 characters"),
  REFRESH_TOKEN_EXPIRES_IN: z.string().default("7d"),
  RESET_PASS_SECRET: z
    .string()
    .min(16, "RESET_PASS_SECRET must be at least 16 characters"),
  RESET_PASS_TOKEN_EXPIRES_IN: z.string().default("15m"),
  RESET_PASS_LINK: z.string().default("http://localhost:3000/reset-password"),
  SALT_ROUND: z.coerce.number().int().min(8).max(15).default(12),

  STRIPE_SECRET_KEY: z.string().optional().default(""),
  STRIPE_WEBHOOK_SECRET: z.string().optional().default(""),

  CLOUDINARY_CLOUD_NAME: z.string().optional().default(""),
  CLOUDINARY_API_KEY: z.string().optional().default(""),
  CLOUDINARY_API_SECRET: z.string().optional().default(""),

  BREVO_FROM_EMAIL: z.string().optional().default("noreply@tourify.local"),
  BREVO_API_KEY: z.string().optional().default(""),

  OPEN_ROUTER_API_KEY: z.string().optional().default(""),

  ADMIN_EMAIL: z.string().email().default("admin@tourify.com"),
  ADMIN_PASSWORD: z.string().min(6).default("Admin@1234"),
}).superRefine((data, ctx) => {
  if (data.NODE_ENV === "production") {
    if (data.ADMIN_PASSWORD === "Admin@1234") {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["ADMIN_PASSWORD"],
        message: "ADMIN_PASSWORD must be changed from the default in production",
      });
    }
    if (data.CLIENT_URL.includes("localhost")) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["CLIENT_URL"],
        message: "CLIENT_URL must not point to localhost in production",
      });
    }
    if (data.RESET_PASS_LINK.includes("localhost")) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["RESET_PASS_LINK"],
        message: "RESET_PASS_LINK must not point to localhost in production",
      });
    }
  }
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  const missing = parsed.error.issues
    .map((i) => `${i.path.join(".")}: ${i.message}`)
    .join("; ");
  throw new Error(`Invalid environment configuration: ${missing}`);
}

const raw = parsed.data;

const envVars = {
  NODE_ENV: raw.NODE_ENV,
  PORT: raw.PORT,
  DATABASE_URL: raw.DATABASE_URL,
  CLIENT_URL: raw.CLIENT_URL,
  SERVER_URL: raw.SERVER_URL,
  OPEN_ROUTER_API_KEY: raw.OPEN_ROUTER_API_KEY,
  STRIPE_SECRET_KEY: raw.STRIPE_SECRET_KEY,
  STRIPE_WEBHOOK_SECRET: raw.STRIPE_WEBHOOK_SECRET,
  RESET_PASS_LINK: raw.RESET_PASS_LINK,
  bcrypt: {
    SALT_ROUND: String(raw.SALT_ROUND),
  },
  jwt: {
    JWT_SECRET: raw.JWT_SECRET,
    ACCESS_TOKEN_EXPIRES_IN: raw.ACCESS_TOKEN_EXPIRES_IN,
    REFRESH_TOKEN_SECRET: raw.REFRESH_TOKEN_SECRET,
    REFRESH_TOKEN_EXPIRES_IN: raw.REFRESH_TOKEN_EXPIRES_IN,
    RESET_PASS_SECRET: raw.RESET_PASS_SECRET,
    RESET_PASS_TOKEN_EXPIRES_IN: raw.RESET_PASS_TOKEN_EXPIRES_IN,
  },
  cloudinary: {
    CLOUDINARY_CLOUD_NAME: raw.CLOUDINARY_CLOUD_NAME,
    CLOUDINARY_API_KEY: raw.CLOUDINARY_API_KEY,
    CLOUDINARY_API_SECRET: raw.CLOUDINARY_API_SECRET,
  },
  admin: {
    ADMIN_EMAIL: raw.ADMIN_EMAIL,
    ADMIN_PASSWORD: raw.ADMIN_PASSWORD,
  },
  brevo: {
    FROM: raw.BREVO_FROM_EMAIL,
    API_KEY: raw.BREVO_API_KEY,
  },
};

export default envVars;
