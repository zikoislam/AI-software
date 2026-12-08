import { Router } from "express";
import { trackingController } from "./tracking.controller";
import { requireAuth } from "../../core/middlewares/auth.middleware";
import { requireTenantContext } from "../../core/middlewares/tenant.middleware";
import { requireRole } from "../../core/middlewares/rbac.middleware";

export const trackingRouter = Router();

trackingRouter.use(requireAuth, requireTenantContext);

trackingRouter.get(
  "/settings",
  (req, res, next) => trackingController.getSettings(req, res, next)
);

trackingRouter.put(
  "/settings",
  requireRole("OWNER", "ADMIN"),
  (req, res, next) => trackingController.saveSettings(req, res, next)
);

trackingRouter.post(
  "/events",
  (req, res, next) => trackingController.dispatchEvent(req, res, next)
);

trackingRouter.post(
  "/test-event",
  requireRole("OWNER", "ADMIN"),
  (req, res, next) => trackingController.sendTestEvent(req, res, next)
);
