import express, { Request, Response } from "express";
import { UserRole } from "@prisma/client";
import httpStatus from "http-status";
import catchAsync from "../../../shared/catchAsync";
import sendResponse from "../../../shared/sendResponse";
import auth from "../../middlewares/auth";
import { prisma } from "../../../shared/prisma";
import { MetaController } from "./meta.controller";

const router = express.Router();

router.get(
  "/",
  auth(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.GUIDE, UserRole.TOURIST),
  MetaController.getDashboardMetadata
);

router.get(
  "/audit-logs",
  auth(UserRole.SUPER_ADMIN, UserRole.ADMIN),
  catchAsync(async (req: Request, res: Response) => {
    const limit = Math.min(Number(req.query.limit) || 50, 200);
    const logs = await prisma.auditLog.findMany({
      take: limit,
      orderBy: { createdAt: "desc" },
      include: {
        actor: { select: { id: true, name: true, email: true, role: true } },
      },
    });
    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Audit logs fetched successfully!",
      data: logs,
    });
  })
);

export const MetaRoutes = router;
