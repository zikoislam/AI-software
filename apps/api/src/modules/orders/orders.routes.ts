/**
 * orders.routes.ts — Order Routes
 *
 * Implements Api-spec.md §3.5
 * Note: POST /orders explicitly restricted to OWNER, ADMIN, OPS. STAFF receives 403.
 */

import { Router } from "express";
import { ordersController } from "./orders.controller";
import { requireAuth } from "../../core/middlewares/auth.middleware";
import { requireTenantContext } from "../../core/middlewares/tenant.middleware";
import { requireRole } from "../../core/middlewares/rbac.middleware";

export const ordersRouter = Router();

// Apply Auth and Tenant Context to all order endpoints
ordersRouter.use(requireAuth, requireTenantContext);

// Read Endpoints (All Roles: OWNER, ADMIN, OPS, STAFF)
ordersRouter.get("/orders", (req, res, next) => ordersController.list(req, res, next));
ordersRouter.get("/orders/:id", (req, res, next) => ordersController.getOne(req, res, next));

// Write Endpoints: STAFF is strictly forbidden from creating or modifying orders
ordersRouter.post(
  "/orders",
  requireRole("OWNER", "ADMIN", "OPS"),
  (req, res, next) => ordersController.create(req, res, next)
);

ordersRouter.patch(
  "/orders/:id/status",
  requireRole("OWNER", "ADMIN", "OPS"),
  (req, res, next) => ordersController.updateStatus(req, res, next)
);

ordersRouter.post(
  "/orders/:id/verify-call",
  requireRole("OWNER", "ADMIN", "OPS"),
  (req, res, next) => ordersController.logCall(req, res, next)
);

