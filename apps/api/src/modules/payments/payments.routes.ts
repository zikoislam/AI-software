/**
 * payments.routes.ts — MFS Transactions & Reconciliation Router
 *
 * Implements Api-spec.md §3.7
 */

import { Router } from "express";
import { paymentsController } from "./payments.controller";
import { requireAuth } from "../../core/middlewares/auth.middleware";
import { requireTenantContext } from "../../core/middlewares/tenant.middleware";
import { requireRole } from "../../core/middlewares/rbac.middleware";

export const paymentsRouter = Router();

// Apply Auth and Tenant Isolation
paymentsRouter.use(requireAuth, requireTenantContext);

// List transactions (All roles)
paymentsRouter.get("/transactions", (req, res, next) =>
  paymentsController.list(req, res, next)
);

// Manual reconciliation (Privileged: OWNER, ADMIN, OPS)
paymentsRouter.post(
  "/match",
  requireRole("OWNER", "ADMIN", "OPS"),
  (req, res, next) => paymentsController.manualMatch(req, res, next)
);

