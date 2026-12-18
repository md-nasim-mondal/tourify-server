import express, { Application, Request, Response } from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import router from "./app/routes";
import globalErrorHandler from "./app/middlewares/globalErrorHandler";
import notFound from "./app/middlewares/notFound";
import { apiLimiter } from "./app/middlewares/rateLimiter";
import { PaymentController } from "./app/modules/payment/payment.controller";
import envVars from "./config/env";
import { prisma } from "./shared/prisma";
import { openApiSpec } from "./docs/openapi";

const app: Application = express();

app.set("trust proxy", 1);
app.use(helmet());

const allowedOrigins = Array.from(
  new Set(
    [
      ...(envVars.NODE_ENV !== "production" ? ["http://localhost:3000"] : []),
      ...envVars.CLIENT_URL.split(",").map((u) => u.trim()),
    ].filter(Boolean)
  )
);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error("Not allowed by CORS"));
      }
    },
    credentials: true,
  })
);

// Mount Stripe webhook BEFORE express.json() so raw body Buffer is preserved for signature verification
app.post(
  "/api/v1/payments/stripe/webhook",
  express.raw({ type: "application/json" }),
  PaymentController.stripeWebhook
);

// Body & Cookie Parsers
app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());
app.use(express.urlencoded({ extended: true, limit: "1mb" }));

// Health check
app.get("/api/v1/health", async (_req: Request, res: Response) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.status(200).json({
      success: true,
      status: "ok",
      database: "connected",
      timestamp: new Date().toISOString(),
    });
  } catch {
    res.status(503).json({
      success: false,
      status: "degraded",
      database: "disconnected",
      timestamp: new Date().toISOString(),
    });
  }
});

// OpenAPI Spec
app.get("/api/docs.json", (_req: Request, res: Response) => {
  res.status(200).json(openApiSpec);
});

// Rate-limited Application Routes
app.use("/api/v1", apiLimiter, router);

// Root Route
app.get("/", (_req: Request, res: Response) => {
  res.status(200).json({
    success: true,
    message: "Tourify Server is Running",
    timestamp: new Date().toISOString(),
  });
});

app.use(globalErrorHandler);
app.use(notFound);

export default app;
