import type { NextFunction, Request, Response } from "express";
import type { ZodObject } from "zod";

const validateRequest =
  (schema: ZodObject<any>) =>
  async (req: Request, _res: Response, next: NextFunction) => {
    try {
      const parsed = (await schema.parseAsync({
        body: req.body,
        query: req.query,
        params: req.params,
        cookies: req.cookies,
      })) as { body?: unknown };

      if (parsed.body !== undefined) {
        req.body = parsed.body;
      }

      return next();
    } catch (err) {
      next(err);
    }
  };

export default validateRequest;
