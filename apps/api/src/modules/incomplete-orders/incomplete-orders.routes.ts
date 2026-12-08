/**
 * incomplete-orders.routes.ts — Incomplete Orders & Recovery API Routes
 *
 * Mounts:
 * - GET  /api/v1/incomplete-orders (List abandoned checkouts & KPI)
 * - POST /api/v1/incomplete-orders/capture (Capture or sync abandoned checkout)
 * - GET  /api/v1/incomplete-orders/settings (Get 1h & 24h recovery settings)
 * - PUT  /api/v1/incomplete-orders/settings (Update recovery templates, delays & coupons)
 * - POST /api/v1/incomplete-orders/:id/recover (Dispatch Stage 1 or Stage 2 recovery message)
 * - POST /api/v1/incomplete-orders/process-scheduled (Trigger scheduled automation runner)
 */

import { Router } from "express";
import { incompleteOrdersController } from "./incomplete-orders.controller";
import { requireAuth } from "../../core/middlewares/auth.middleware";
import { requireTenantContext } from "../../core/middlewares/tenant.middleware";
import { requireRole } from "../../core/middlewares/rbac.middleware";

export const incompleteOrdersRouter = Router();

// Public/Internal hook for web storefront / webhook capture
incompleteOrdersRouter.post(
  "/capture",
  requireAuth,
  requireTenantContext,
  (req, res, next) => incompleteOrdersController.captureIncompleteOrder(req, res, next)
);

// Protected routes for dashboard operations
incompleteOrdersRouter.use(requireAuth, requireTenantContext, requireRole("ADMIN", "OWNER", "STAFF"));

incompleteOrdersRouter.get(
  "/",
  (req, res, next) => incompleteOrdersController.getIncompleteOrders(req, res, next)
);

incompleteOrdersRouter.get(
  "/settings",
  (req, res, next) => incompleteOrdersController.getSettings(req, res, next)
);

incompleteOrdersRouter.put(
  "/settings",
  (req, res, next) => incompleteOrdersController.updateSettings(req, res, next)
);

incompleteOrdersRouter.post(
  "/:id/recover",
  (req, res, next) => incompleteOrdersController.dispatchRecoveryMessage(req, res, next)
);

incompleteOrdersRouter.post(
  "/process-scheduled",
  (req, res, next) => incompleteOrdersController.processScheduledRecoveries(req, res, next)
);
