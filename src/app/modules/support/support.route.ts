import express, { Request, Response } from "express";
import httpStatus from "http-status";
import { z } from "zod";
import catchAsync from "../../../shared/catchAsync";
import sendResponse from "../../../shared/sendResponse";
import validateRequest from "../../middlewares/validateRequest";
import { authLimiter } from "../../middlewares/rateLimiter";
import emailSender from "../../utils/emailSender";
import envVars from "../../../config/env";

const router = express.Router();

const contactValidation = z.object({
  body: z
    .object({
      name: z.string().min(2).max(100),
      email: z.string().email(),
      subject: z.string().min(3).max(160),
      message: z.string().min(10).max(3000),
    })
    .strict(),
});

router.post(
  "/contact",
  authLimiter,
  validateRequest(contactValidation),
  catchAsync(async (req: Request, res: Response) => {
    const { name, email, subject, message } = req.body;
    await emailSender(
      envVars.admin.ADMIN_EMAIL,
      `<div style="font-family:sans-serif">
        <h3>Tourify Contact Inquiry</h3>
        <p><strong>From:</strong> ${name} (${email})</p>
        <p><strong>Subject:</strong> ${subject}</p>
        <p>${message}</p>
      </div>`,
      `[Tourify Support] ${subject}`
    );

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Message sent! Our support team will reply to your email.",
      data: { received: true },
    });
  })
);

export const SupportRoutes = router;
