/**
 * integrations.routes.ts — Routes for Social Channel Integrations
 */

import { Router } from "express";
import { integrationsController } from "./integrations.controller";
import { requireAuth } from "../../core/middlewares/auth.middleware";
import { requireTenantContext } from "../../core/middlewares/tenant.middleware";
import { requireRole } from "../../core/middlewares/rbac.middleware";

export const integrationsRouter = Router();

// Webhook setup info (Tenant authenticated)
integrationsRouter.get(
  "/webhook-info",
  requireAuth,
  requireTenantContext,
  (req, res, next) => integrationsController.getWebhookInfo(req, res, next)
);

// Channel lifecycle (OWNER and ADMIN only)
integrationsRouter.get(
  "/channels",
  requireAuth,
  requireTenantContext,
  requireRole("OWNER", "ADMIN"),
  (req, res, next) => integrationsController.listChannels(req, res, next)
);

integrationsRouter.post(
  "/channels",
  requireAuth,
  requireTenantContext,
  requireRole("OWNER", "ADMIN"),
  (req, res, next) => integrationsController.connectChannel(req, res, next)
);

integrationsRouter.get(
  "/channels/:id",
  requireAuth,
  requireTenantContext,
  requireRole("OWNER", "ADMIN"),
  (req, res, next) => integrationsController.getChannel(req, res, next)
);

integrationsRouter.patch(
  "/channels/:id",
  requireAuth,
  requireTenantContext,
  requireRole("OWNER", "ADMIN"),
  (req, res, next) => integrationsController.updateChannel(req, res, next)
);

integrationsRouter.patch(
  "/channels/:id/toggle",
  requireAuth,
  requireTenantContext,
  requireRole("OWNER", "ADMIN"),
  (req, res, next) => integrationsController.toggleChannel(req, res, next)
);

integrationsRouter.post(
  "/channels/:id/rotate-token",
  requireAuth,
  requireTenantContext,
  requireRole("OWNER", "ADMIN"),
  (req, res, next) => integrationsController.rotateToken(req, res, next)
);

integrationsRouter.post(
  "/channels/:id/validate-token",
  requireAuth,
  requireTenantContext,
  requireRole("OWNER", "ADMIN"),
  (req, res, next) => integrationsController.validateToken(req, res, next)
);

integrationsRouter.get(
  "/channels/:id/audit",
  requireAuth,
  requireTenantContext,
  requireRole("OWNER", "ADMIN"),
  (req, res, next) => integrationsController.listAudit(req, res, next)
);

integrationsRouter.delete(
  "/channels/:id",
  requireAuth,
  requireTenantContext,
  requireRole("OWNER", "ADMIN"),
  (req, res, next) => integrationsController.deleteChannel(req, res, next)
);

