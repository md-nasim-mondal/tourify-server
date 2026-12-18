import express, { Request, Response } from "express";
import httpStatus from "http-status";
import { z } from "zod";
import catchAsync from "../../../shared/catchAsync";
import sendResponse from "../../../shared/sendResponse";
import validateRequest from "../../middlewares/validateRequest";
import { authLimiter } from "../../middlewares/rateLimiter";
import { AiService } from "./ai.service";

const router = express.Router();

const planTripValidation = z.object({
  body: z
    .object({
      destination: z.string().min(2).max(100),
      days: z.coerce.number().int().min(1).max(7),
      budget: z.coerce.number().positive().max(100000),
      travelersCount: z.coerce.number().int().min(1).max(20).default(2),
      interests: z.array(z.string()).max(10).optional(),
    })
    .strict(),
});

router.post(
  "/plan-trip",
  authLimiter,
  validateRequest(planTripValidation),
  catchAsync(async (req: Request, res: Response) => {
    const result = await AiService.planTrip(req.body);
    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Trip itinerary generated successfully!",
      data: result,
    });
  })
);

export const AiRoutes = router;
