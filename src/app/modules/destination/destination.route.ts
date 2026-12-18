import express, { Request, Response } from "express";
import httpStatus from "http-status";
import { UserRole } from "@prisma/client";
import { z } from "zod";
import catchAsync from "../../../shared/catchAsync";
import sendResponse from "../../../shared/sendResponse";
import auth from "../../middlewares/auth";
import validateRequest from "../../middlewares/validateRequest";
import { DestinationService } from "./destination.service";

const router = express.Router();

const createDestinationValidation = z.object({
  body: z
    .object({
      name: z.string().min(2).max(100),
      slug: z.string().min(2).max(100),
      country: z.string().min(2).max(100),
      description: z.string().min(10).max(2000),
      coverImage: z.string().url(),
      latitude: z.coerce.number().min(-90).max(90),
      longitude: z.coerce.number().min(-180).max(180),
      isFeatured: z.boolean().optional(),
    })
    .strict(),
});

router.get(
  "/",
  catchAsync(async (req: Request, res: Response) => {
    const featured = req.query.featured === "true";
    const data = await DestinationService.getAllDestinations(featured);
    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Destinations fetched successfully!",
      data,
    });
  })
);

router.get(
  "/:slug",
  catchAsync(async (req: Request, res: Response) => {
    const data = await DestinationService.getDestinationBySlug(
      req.params.slug as string
    );
    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Destination fetched successfully!",
      data,
    });
  })
);

router.post(
  "/",
  auth(UserRole.ADMIN, UserRole.SUPER_ADMIN),
  validateRequest(createDestinationValidation),
  catchAsync(async (req: Request, res: Response) => {
    const data = await DestinationService.createDestination(req.body);
    sendResponse(res, {
      statusCode: httpStatus.CREATED,
      success: true,
      message: "Destination created successfully!",
      data,
    });
  })
);

export const DestinationRoutes = router;
