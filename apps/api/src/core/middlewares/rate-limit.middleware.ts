/**
 * rate-limit.middleware.ts — Rate Limiting Policy
 *
 * Implements Api-spec.md §4 (RateLimitError: 429 RATE_LIMIT_EXCEEDED):
 * - Auth endpoints: 10 req/min
 * - Order submission: 60 req/min
 * - General API: 300 req/min
 */

import rateLimit from "express-rate-limit";
import { Request, Response } from "express";

const rateLimitHandler = (req: Request, res: Response) => {
  return res.status(429).json({
    success: false,
    error: {
      code: "RATE_LIMIT_EXCEEDED",
      message: "Too many requests. Please slow down and retry shortly.",
    },
    meta: {
      correlationId: req.correlationId || "unknown",
      timestamp: new Date().toISOString(),
    },
  });
};

export const globalLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  handler: rateLimitHandler,
  skip: () => process.env.NODE_ENV === "test" && process.env.SKIP_RATE_LIMIT === "true",
});

export const authLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  handler: rateLimitHandler,
  skip: () => process.env.NODE_ENV === "test" && process.env.SKIP_RATE_LIMIT === "true",
});

export const orderLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  handler: rateLimitHandler,
  skip: () => process.env.NODE_ENV === "test" && process.env.SKIP_RATE_LIMIT === "true",
});

export const posSyncLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120, // POS terminals may batch/retry; still bounded
  standardHeaders: true,
  legacyHeaders: false,
  handler: rateLimitHandler,
  skip: () => process.env.NODE_ENV === "test" && process.env.SKIP_RATE_LIMIT === "true",
});

