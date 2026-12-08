import { Router } from "express";
import { couponController } from "./coupons.controller";
import { requireAuth } from "../../core/middlewares/auth.middleware";
import { requireTenantContext } from "../../core/middlewares/tenant.middleware";
import { requireRole } from "../../core/middlewares/rbac.middleware";

export const couponRouter = Router();

// Validate endpoint: can be called during checkout
couponRouter.post(
  "/validate",
  requireAuth,
  requireTenantContext,
  (req, res, next) => couponController.validate(req, res, next)
);

// Admin / Dashboard management routes
couponRouter.get(
  "/",
  requireAuth,
  requireTenantContext,
  (req, res, next) => couponController.list(req, res, next)
);

couponRouter.get(
  "/:id",
  requireAuth,
  requireTenantContext,
  (req, res, next) => couponController.getById(req, res, next)
);

couponRouter.post(
  "/",
  requireAuth,
  requireTenantContext,
  requireRole("OWNER", "ADMIN", "STAFF"),
  (req, res, next) => couponController.create(req, res, next)
);

couponRouter.put(
  "/:id",
  requireAuth,
  requireTenantContext,
  requireRole("OWNER", "ADMIN"),
  (req, res, next) => couponController.update(req, res, next)
);

couponRouter.delete(
  "/:id",
  requireAuth,
  requireTenantContext,
  requireRole("OWNER", "ADMIN"),
  (req, res, next) => couponController.delete(req, res, next)
);
