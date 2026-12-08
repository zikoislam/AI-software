/**
 * pos.routes.ts — POS Terminal Key Management & Sync Routes
 *
 * Implements Api-spec.md §3.8:
 * - POST /api/v1/pos/keys (OWNER/ADMIN only)
 * - GET /api/v1/pos/keys (OWNER/ADMIN/OPS)
 * - DELETE /api/v1/pos/keys/:id (OWNER/ADMIN only)
 * - POST /api/v1/pos/sync (Authenticated via x-tenant-pos-key & x-client-version)
 */

import { Router } from "express";
import { posController } from "./pos.controller";
import { requireAuth } from "../../core/middlewares/auth.middleware";
import { requireTenantContext } from "../../core/middlewares/tenant.middleware";
import { requireRole } from "../../core/middlewares/rbac.middleware";
import { requirePosAuth } from "../../core/middlewares/pos-auth.middleware";

export const posRouter = Router();

// 1. POS Terminal API Key Management (Dashboard Users)
posRouter.post(
  "/keys",
  requireAuth,
  requireTenantContext,
  requireRole("OWNER", "ADMIN"),
  (req, res, next) => posController.generateKey(req, res, next)
);

posRouter.get(
  "/keys",
  requireAuth,
  requireTenantContext,
  requireRole("OWNER", "ADMIN", "OPS"),
  (req, res, next) => posController.listKeys(req, res, next)
);

posRouter.delete(
  "/keys/:id",
  requireAuth,
  requireTenantContext,
  requireRole("OWNER", "ADMIN"),
  (req, res, next) => posController.revokeKey(req, res, next)
);

// 2. POS Offline/Online Buffer Sync (POS Terminal device calls with x-tenant-pos-key)
posRouter.post(
  "/sync",
  requirePosAuth,
  (req, res, next) => posController.syncSale(req, res, next)
);

