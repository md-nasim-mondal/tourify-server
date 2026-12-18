import { Prisma } from "@prisma/client";
import { NextFunction, Request, Response } from "express";
import httpStatus from "http-status";
import { MulterError } from "multer";
import { ZodError } from "zod";
import envVars from "../../config/env";

const globalErrorHandler = (
  err: any,
  _req: Request,
  res: Response,
  _next: NextFunction
) => {
  let statusCode: number = err?.statusCode || httpStatus.INTERNAL_SERVER_ERROR;
  let message: string = err?.message || "Something went wrong!";
  let errorDetails: unknown = undefined;

  if (err instanceof ZodError) {
    statusCode = httpStatus.BAD_REQUEST;
    message = "Validation failed";
    errorDetails = err.issues.map((issue) => ({
      path: issue.path.join("."),
      message: issue.message,
    }));
  } else if (err instanceof MulterError) {
    statusCode = httpStatus.BAD_REQUEST;
    message = err.message || "File upload error";
  } else if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2002") {
      statusCode = httpStatus.CONFLICT;
      message = "Duplicate record already exists";
    } else if (err.code === "P2003") {
      statusCode = httpStatus.BAD_REQUEST;
      message = "Invalid reference constraint";
    } else if (err.code === "P2025") {
      statusCode = httpStatus.NOT_FOUND;
      message = "Record not found";
    } else if (err.code === "P1000") {
      statusCode = httpStatus.BAD_GATEWAY;
      message = "Database authentication failed";
    } else {
      statusCode = httpStatus.BAD_REQUEST;
      message = "Database operation failed";
    }
  } else if (err instanceof Prisma.PrismaClientValidationError) {
    statusCode = httpStatus.BAD_REQUEST;
    message = "Invalid database query";
  } else if (err?.name === "TokenExpiredError") {
    statusCode = httpStatus.UNAUTHORIZED;
    message = "Token expired!";
  } else if (err?.name === "JsonWebTokenError") {
    statusCode = httpStatus.UNAUTHORIZED;
    message = "Invalid token!";
  } else if (statusCode === httpStatus.INTERNAL_SERVER_ERROR && envVars.NODE_ENV === "production") {
    message = "Internal server error";
  }

  const responseBody: Record<string, unknown> = {
    success: false,
    message,
  };

  if (errorDetails !== undefined) {
    responseBody.error = { issues: errorDetails };
  } else if (envVars.NODE_ENV !== "production" && statusCode >= 500) {
    responseBody.error = { name: err?.name, message: err?.message };
  }

  res.status(statusCode).json(responseBody);
};

export default globalErrorHandler;
