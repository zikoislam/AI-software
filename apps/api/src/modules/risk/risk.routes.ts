/**
 * risk.routes.ts — Customer Risk & OTP Verification Routes
 *
 * Implements Api-spec.md §3.5.6, §3.5.7, §3.8, §3.9
 */

import { Router } from "express";
import { riskController } from "./risk.controller";
import { requireAuth } from "../../core/middlewares/auth.middleware";
import { requireTenantContext } from "../../core/middlewares/tenant.middleware";
import { requireRole } from "../../core/middlewares/rbac.middleware";

export const riskRouter = Router();

// Apply Auth and Tenant Isolation
riskRouter.use(requireAuth, requireTenantContext);

// 1. Customer Risk Evaluation (Available to all authenticated staff: OWNER, ADMIN, OPS, STAFF)
riskRouter.get("/customers/risk/:phone", (req, res, next) =>
  riskController.evaluateRisk(req, res, next)
);

// 2. Communal Blacklist Customer (Restricted to OWNER, ADMIN)
riskRouter.post(
  "/customers/blacklist",
  requireRole("OWNER", "ADMIN"),
  (req, res, next) => riskController.blacklistCustomer(req, res, next)
);

// 3. Automated OTP Verification Flow (Orders)
riskRouter.post("/orders/:id/dispatch-otp", (req, res, next) =>
  riskController.dispatchOtp(req, res, next)
);

riskRouter.post("/orders/:id/verify-otp", (req, res, next) =>
  riskController.verifyOtp(req, res, next)
);

// 4. Conditional COD & Fraud Settings (OWNER, ADMIN)
riskRouter.get("/fraud-settings", (req, res, next) =>
  riskController.getFraudSettings(req, res, next)
);

riskRouter.put(
  "/fraud-settings",
  requireRole("OWNER", "ADMIN"),
  (req, res, next) => riskController.saveFraudSettings(req, res, next)
);

// 5. Unlock Order COD (Manual Advance Verification by Staff/Ops)
riskRouter.post(
  "/orders/:id/unlock-cod",
  requireRole("OWNER", "ADMIN", "OPS"),
  (req, res, next) => riskController.unlockCod(req, res, next)
);

