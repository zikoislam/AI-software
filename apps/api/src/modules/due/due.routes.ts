/**
 * due.routes.ts — Due Manager API Routes
 *
 * Mounts:
 * - GET  /api/v1/due/courier-receivables (Courier receivables overview)
 * - POST /api/v1/due/courier-receivables/settle (Settle courier consignments payout)
 * - GET  /api/v1/due/customer-dues (Customer due ledger & partial payments)
 * - POST /api/v1/due/customer-dues (Create manual customer due)
 * - POST /api/v1/due/customer-dues/:id/payments (Record customer payment)
 * - POST /api/v1/due/customer-dues/:id/remind (Send due reminder via WhatsApp/SMS)
 */

import { Router } from "express";
import { dueController } from "./due.controller";
import { requireAuth } from "../../core/middlewares/auth.middleware";
import { requireTenantContext } from "../../core/middlewares/tenant.middleware";
import { requireRole } from "../../core/middlewares/rbac.middleware";

export const dueRouter = Router();

dueRouter.use(requireAuth, requireTenantContext, requireRole("ADMIN", "OWNER", "STAFF"));

// 1. Courier Receivables
dueRouter.get(
  "/courier-receivables",
  (req, res, next) => dueController.getCourierReceivables(req, res, next)
);

dueRouter.post(
  "/courier-receivables/settle",
  (req, res, next) => dueController.settleCourierConsignments(req, res, next)
);

// 2. Customer Due Ledger
dueRouter.get(
  "/customer-dues",
  (req, res, next) => dueController.getCustomerDues(req, res, next)
);

dueRouter.post(
  "/customer-dues",
  (req, res, next) => dueController.createCustomerDue(req, res, next)
);

dueRouter.post(
  "/customer-dues/:id/payments",
  (req, res, next) => dueController.recordCustomerPayment(req, res, next)
);

dueRouter.post(
  "/customer-dues/:id/remind",
  (req, res, next) => dueController.sendDueReminder(req, res, next)
);
