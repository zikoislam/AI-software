/**
 * app.ts — Express Bootstrap and Pipeline Configuration
 *
 * Configures Middlewares in strictly compliant order:
 * 1. Security & CORS
 * 2. Correlation ID
 * 3. rawBody capture + json parser (before any routing for Meta Webhook signature)
 * 4. Mount Domain Feature Routers
 * 5. 404 Handler
 * 6. Global Uniform Error Handling
 *
 * Phase 2 Pipeline Integration
 */

import "./types/express";
import express, { Express, Request, Response } from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { env } from "./core/config/env";
import { correlationIdMiddleware } from "./core/middlewares/correlation.middleware";
import { globalErrorHandler } from "./core/middlewares/error.middleware";
import { NotFoundError } from "./core/errors/app.error";
import { authRouter } from "./modules/auth/auth.routes";
import { catalogRouter } from "./modules/catalog/catalog.routes";
import { webhooksRouter } from "./modules/webhooks/webhooks.routes";
import { geoRouter } from "./modules/geo/geo.routes";
import { riskRouter } from "./modules/risk/risk.routes";
import { ordersRouter } from "./modules/orders/orders.routes";
import { logisticsRouter } from "./modules/logistics/logistics.routes";
import { paymentsRouter } from "./modules/payments/payments.routes";
import { posRouter } from "./modules/pos/pos.routes";
import { reportsRouter } from "./modules/reports/reports.routes";
import { integrationsRouter } from "./modules/integrations/integrations.routes";
import { conversationsRouter } from "./modules/meta/conversations.routes";
import { trackingRouter } from "./modules/tracking/tracking.routes";
import { couponRouter } from "./modules/coupons/coupons.routes";
import { feedsRouter } from "./modules/feeds/feeds.routes";
import { dueRouter } from "./modules/due/due.routes";
import { incompleteOrdersRouter } from "./modules/incomplete-orders/incomplete-orders.routes";
import { reviewsRouter } from "./modules/reviews/reviews.routes";
import { requireAuth } from "./core/middlewares/auth.middleware";
import { requireTenantContext } from "./core/middlewares/tenant.middleware";
import { requireRole } from "./core/middlewares/rbac.middleware";
import { globalLimiter, authLimiter, orderLimiter, posSyncLimiter } from "./core/middlewares/rate-limit.middleware";

export const app: Express = express();

// 1. Basic Security & CORS
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", "data:", "https:"],
        connectSrc: ["'self'"],
        fontSrc: ["'self'"],
        objectSrc: ["'none'"],
        mediaSrc: ["'self'"],
        frameSrc: ["'none'"],
      },
    },
    crossOriginEmbedderPolicy: false,
  })
);
app.use(
  cors({
    origin: env.CORS_ORIGIN,
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: [
      "Content-Type",
      "Authorization",
      "x-correlation-id",
      "x-pos-key",
      "x-tenant-pos-key",
      "x-client-version",
      "x-idempotency-key",
    ],
  })
);

// Rate Limiter
app.use("/api/", globalLimiter);
app.use("/api/v1/auth/login", authLimiter);
app.use("/api/v1/orders", orderLimiter);
app.use("/api/v1/pos/sync", posSyncLimiter);

// 2. Correlation ID tagging
app.use(correlationIdMiddleware);

// 3. Raw Body Capture & JSON parsing (Required for HMAC-SHA256 signature verification)
app.use(
  express.json({
    verify: (req: Request, _res: Response, buf: Buffer) => {
      req.rawBody = buf;
    },
    limit: "10mb",
  })
);
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// 4. Infrastructure Health Check
app.get("/health", (req: Request, res: Response) => {
  res.status(200).json({
    success: true,
    data: {
      status: "HEALTHY",
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
    },
    meta: {
      correlationId: req.correlationId,
      timestamp: new Date().toISOString(),
    },
  });
});

// API Info
app.get("/api/v1", (req: Request, res: Response) => {
  res.status(200).json({
    success: true,
    data: {
      service: "Omnichannel F-Commerce Engine API",
      version: "v1.1.0",
      phases: "Phase 0, Phase 1, Phase 2 Completed",
    },
    meta: {
      correlationId: req.correlationId,
      timestamp: new Date().toISOString(),
    },
  });
});

// 5. Mount Feature Routers
app.use("/api/v1/auth", authRouter);
app.use("/api/v1/webhooks", webhooksRouter);
app.use("/api/v1/geo", geoRouter);
app.use("/api/v1/risk", riskRouter);
app.use("/api/v1", riskRouter);
app.use("/api/v1/mfs", paymentsRouter);
app.use("/api/v1/pos", posRouter);
app.use("/api/v1/reports", reportsRouter);
app.use("/api/v1/integrations", integrationsRouter);
app.use("/api/v1/conversations", conversationsRouter);
app.use("/api/v1/tracking", trackingRouter);
app.use("/api/v1/coupons", couponRouter);
app.use("/api/v1/feeds", feedsRouter);
app.use("/api/v1/due", dueRouter);
app.use("/api/v1/incomplete-orders", incompleteOrdersRouter);
app.use("/api/v1/reviews", reviewsRouter);
app.use("/api/v1", ordersRouter);
app.use("/api/v1", logisticsRouter);
app.use("/api/v1", catalogRouter);

// RBAC Guard Test Verification Route
app.get(
  "/api/v1/test/admin-only",
  requireAuth,
  requireTenantContext,
  requireRole("ADMIN", "OWNER"),
  (req: Request, res: Response) => {
    res.status(200).json({
      success: true,
      data: {
        message: "Welcome privileged user",
        user: req.user,
      },
      meta: {
        correlationId: req.correlationId,
        timestamp: new Date().toISOString(),
      },
    });
  }
);

// 6. 404 handler
app.use((req: Request, _res: Response, next) => {
  next(new NotFoundError(`Cannot ${req.method} ${req.path}`));
});

// 7. Global Uniform Error Handling (Strict order: Zod -> AppError -> 1205 -> 500)
app.use(globalErrorHandler);
