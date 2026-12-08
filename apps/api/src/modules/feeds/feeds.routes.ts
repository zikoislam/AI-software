import { Router } from "express";
import { feedController } from "./feeds.controller";
import { requireAuth } from "../../core/middlewares/auth.middleware";
import { requireTenantContext } from "../../core/middlewares/tenant.middleware";
import { requireRole } from "../../core/middlewares/rbac.middleware";

export const feedsRouter = Router();

// 1. Public Feed Endpoints (Polled by Meta Commerce Manager & Google Merchant Center)
feedsRouter.get(
  "/:tenantId/facebook.xml",
  (req, res, next) => feedController.getFacebookXml(req, res, next)
);

feedsRouter.get(
  "/:tenantId/google.xml",
  (req, res, next) => feedController.getGoogleXml(req, res, next)
);

// 2. Authenticated Management Endpoints (Merchant Dashboard)
feedsRouter.get(
  "/settings",
  requireAuth,
  requireTenantContext,
  (req, res, next) => feedController.getSettings(req, res, next)
);

feedsRouter.put(
  "/settings",
  requireAuth,
  requireTenantContext,
  requireRole("OWNER", "ADMIN"),
  (req, res, next) => feedController.saveSettings(req, res, next)
);
