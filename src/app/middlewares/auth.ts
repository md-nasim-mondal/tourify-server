import httpStatus from "http-status";
import { NextFunction, Request, Response } from "express";
import { UserStatus } from "@prisma/client";
import type { Secret } from "jsonwebtoken";
import { jwtHelpers } from "../../helpers/jwtHelpers";
import ApiError from "../errors/ApiError";
import envVars from "../../config/env";
import { prisma } from "../../shared/prisma";

const auth = (...roles: string[]) => {
  return async (
    req: Request & { user?: any },
    _res: Response,
    next: NextFunction
  ) => {
    try {
      let token = req.cookies?.accessToken as string | undefined;

      if (!token && req.headers.authorization) {
        const authHeader = req.headers.authorization;
        token = authHeader.startsWith("Bearer ")
          ? authHeader.slice(7).trim()
          : authHeader.trim();
      }

      if (!token) {
        throw new ApiError(httpStatus.UNAUTHORIZED, "You are not authorized!");
      }

      const verifiedUser = jwtHelpers.verifyToken(
        token,
        envVars.jwt.JWT_SECRET as Secret
      );

      const dbUser = await prisma.user.findUnique({
        where: { id: verifiedUser.id },
        select: {
          id: true,
          email: true,
          role: true,
          status: true,
          tokenVersion: true,
        },
      });

      if (!dbUser || dbUser.status !== UserStatus.ACTIVE) {
        throw new ApiError(
          httpStatus.UNAUTHORIZED,
          "Account is inactive or not found!"
        );
      }

      if (
        typeof verifiedUser.tv === "number" &&
        dbUser.tokenVersion !== verifiedUser.tv
      ) {
        throw new ApiError(
          httpStatus.UNAUTHORIZED,
          "Session has been invalidated. Please login again."
        );
      }

      req.user = {
        id: dbUser.id,
        email: dbUser.email,
        role: dbUser.role,
      };

      if (roles.length && !roles.includes(dbUser.role)) {
        throw new ApiError(httpStatus.FORBIDDEN, "Forbidden access!");
      }

      next();
    } catch (err) {
      next(err);
    }
  };
};

export default auth;
