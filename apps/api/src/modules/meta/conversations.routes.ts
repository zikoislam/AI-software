/**
 * conversations.routes.ts — Express Router for Inbox Threads & Settings
 */

import { Router } from "express";
import { conversationsController } from "./conversations.controller";
import { requireAuth } from "../../core/middlewares/auth.middleware";
import { requireTenantContext } from "../../core/middlewares/tenant.middleware";
import { requireRole } from "../../core/middlewares/rbac.middleware";

export const conversationsRouter = Router();

// 1. Thread listing & message stream
conversationsRouter.get(
  "/threads",
  requireAuth,
  requireTenantContext,
  (req, res, next) => conversationsController.listThreads(req, res, next)
);

conversationsRouter.get(
  "/threads/:id/messages",
  requireAuth,
  requireTenantContext,
  (req, res, next) => conversationsController.getThreadMessages(req, res, next)
);

// 2. Manual CSR Reply from Inbox (OWNER, ADMIN, OPS, STAFF)
conversationsRouter.post(
  "/threads/:id/reply",
  requireAuth,
  requireTenantContext,
  requireRole("OWNER", "ADMIN", "OPS", "STAFF"),
  (req, res, next) => conversationsController.sendManualReply(req, res, next)
);

// 3. Human Handoff toggle
conversationsRouter.patch(
  "/threads/:id/handoff",
  requireAuth,
  requireTenantContext,
  requireRole("OWNER", "ADMIN", "OPS", "STAFF"),
  (req, res, next) => conversationsController.toggleHumanHandoff(req, res, next)
);

// 4. Auto-Reply Settings (OWNER, ADMIN)
conversationsRouter.get(
  ["/auto-reply-settings", "/settings"],
  requireAuth,
  requireTenantContext,
  (req, res, next) => conversationsController.getAutoReplySettings(req, res, next)
);

conversationsRouter.put(
  ["/auto-reply-settings", "/settings"],
  requireAuth,
  requireTenantContext,
  requireRole("OWNER", "ADMIN"),
  (req, res, next) => conversationsController.saveAutoReplySettings(req, res, next)
);
