/**
 * error.middleware.ts — Global Express Error Handler
 *
 * Implements strict catch order per prompt.md Phase 2:
 * 1. ZodError → 400 VALIDATION_FAILED
 * 2. AppError subclasses (including ConcurrencyStockError) → err.httpStatusCode
 * 3. Raw MSSQL deadlock err.number === 1205 → 409 CONCURRENCY_CONFLICT_RETRY
 * 4. Fallback → 500 INTERNAL_SERVER_ERROR
 */

import { Request, Response, NextFunction } from "express";
import { ZodError } from "zod";
import { AppError } from "../errors/app.error";
import { logger } from "../utils/logger";
import { isProduction } from "../config/env";

export const globalErrorHandler = (
  err: any,
  req: Request,
  res: Response,
  _next: NextFunction
) => {
  const correlationId = req.correlationId || "unknown";
  const timestamp = new Date().toISOString();

  // 1. Zod Validation Error Handler
  if (err instanceof ZodError) {
    const details = err.errors.map((e) => ({
      field: e.path.join("."),
      message: e.message,
    }));

    return res.status(400).json({
      success: false,
      error: {
        code: "VALIDATION_FAILED",
        message: "Request validation failed",
        details,
      },
      meta: { correlationId, timestamp },
    });
  }

  // 2. Standard AppError Hierarchy & Custom HTTP Errors
  if (err instanceof AppError || err?.httpStatusCode) {
    const statusCode = err.httpStatusCode || 500;
    const errorCode = err.errorCode || "OPERATIONAL_ERROR";

    logger.warn(`Operational Error: [${errorCode}] ${err.message}`, {
      correlationId,
      tenantId: req.tenantId,
      httpStatusCode: statusCode,
      errorCode,
      details: err.details,
    });

    return res.status(statusCode).json({
      success: false,
      error: {
        code: errorCode,
        message: err.message,
        ...(err.details && { details: err.details }),
      },
      meta: { correlationId, timestamp },
    });
  }

  // 3. Raw MSSQL Deadlock Detection (Error Number 1205)
  if (
    err?.number === 1205 ||
    (err?.code === "EREQUEST" && err?.message?.includes("deadlock victim")) ||
    err?.originalError?.info?.number === 1205
  ) {
    logger.error("Raw MSSQL Deadlock (1205) intercepted at middleware layer", {
      correlationId,
      tenantId: req.tenantId,
      error: err.message,
    });

    return res.status(409).json({
      success: false,
      error: {
        code: "CONCURRENCY_CONFLICT_RETRY",
        message: "The database transaction was aborted due to concurrent contention. Please retry.",
      },
      meta: { correlationId, timestamp },
    });
  }

  // 4. Generic Fallback (Masks stack trace in production)
  logger.error("Unhandled Server Exception caught in globalErrorHandler", {
    correlationId,
    tenantId: req.tenantId,
    error: err.message,
    stack: isProduction ? undefined : err.stack,
  });

  return res.status(500).json({
    success: false,
    error: {
      code: "INTERNAL_SERVER_ERROR",
      message: isProduction ? "An internal server error occurred" : err.message,
    },
    meta: { correlationId, timestamp },
  });
};
