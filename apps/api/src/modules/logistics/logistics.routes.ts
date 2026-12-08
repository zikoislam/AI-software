/**
 * logistics.routes.ts — Logistics, Dispatch & Thermal Printing Router
 *
 * Implements Api-spec.md §3.6
 */

import { Router } from "express";
import { logisticsController } from "./logistics.controller";
import { requireAuth } from "../../core/middlewares/auth.middleware";
import { requireTenantContext } from "../../core/middlewares/tenant.middleware";
import { requireRole } from "../../core/middlewares/rbac.middleware";

export const logisticsRouter = Router();

// Apply Auth and Tenant Isolation
logisticsRouter.use(requireAuth, requireTenantContext);

// 1. Dispatch Order to Courier (OWNER, ADMIN, OPS)
logisticsRouter.post(
  "/couriers/dispatch",
  requireRole("OWNER", "ADMIN", "OPS"),
  (req, res, next) => logisticsController.dispatch(req, res, next)
);

// 1b. Bulk Dispatch Orders to a Courier (OWNER, ADMIN, OPS) — single API call, per-order results
logisticsRouter.post(
  "/couriers/dispatch/bulk",
  requireRole("OWNER", "ADMIN", "OPS"),
  (req, res, next) => logisticsController.bulkDispatch(req, res, next)
);

// 2. Stream Bulk 4x6 Thermal Shipping Labels as PDF (All Staff)
logisticsRouter.post(
  "/logistics/labels/bulk",
  (req, res, next) => logisticsController.bulkLabels(req, res, next)
);

// 2b. Stream Single 4x6 Thermal Shipping Label as PDF (All Staff)
logisticsRouter.get(
  "/logistics/labels/:orderId",
  (req, res, next) => logisticsController.singleLabel(req, res, next)
);

// 3. Get End-of-Day Dispatch Manifest (All Staff)
logisticsRouter.get(
  "/logistics/manifest",
  (req, res, next) => logisticsController.getManifest(req, res, next)
);

