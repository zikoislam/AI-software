/**
 * reports.routes.ts — Reports & Analytics API Routes
 *
 * Implements Api-spec.md §3.10:
 * - GET /api/v1/reports/executive-kpi (ADMIN, OWNER)
 * - GET /api/v1/reports/remittance-audit (ADMIN, OWNER)
 */

import { Router } from "express";
import { reportsController } from "./reports.controller";
import { requireAuth } from "../../core/middlewares/auth.middleware";
import { requireTenantContext } from "../../core/middlewares/tenant.middleware";
import { requireRole } from "../../core/middlewares/rbac.middleware";

export const reportsRouter = Router();

// Apply Auth, Tenant Context, and RBAC to all report endpoints
reportsRouter.use(requireAuth, requireTenantContext, requireRole("ADMIN", "OWNER"));

// 1. Executive Overview & RTO Rate KPI
reportsRouter.get(
  "/executive-kpi",
  (req, res, next) => reportsController.getExecutiveKpi(req, res, next)
);

// 2. Courier Remittance Discrepancy & Overcharge Audit
reportsRouter.get(
  "/remittance-audit",
  (req, res, next) => reportsController.getRemittanceAudit(req, res, next)
);

// 2b. Export remittance audit as CSV
reportsRouter.get(
  "/remittance-audit/export",
  (req, res, next) => reportsController.exportRemittanceAuditCsv(req, res, next)
);

// 3. Total Reporting (P&L, COGS, Delivery vs RTO, Top Selling Products, Channel Report)
reportsRouter.get(
  "/total-reporting",
  (req, res, next) => reportsController.getTotalReporting(req, res, next)
);

// 3b. Export Total Reporting P&L Summary as CSV
reportsRouter.get(
  "/total-reporting/export",
  (req, res, next) => reportsController.exportTotalReportingCsv(req, res, next)
);

