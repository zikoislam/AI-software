/**
 * reviews.routes.ts — Rating & Review Engine API Routes
 *
 * Mounts:
 * - GET  /api/v1/reviews/public/:tenantId/:productId (Public product reviews)
 * - POST /api/v1/reviews/submit (Submit review via chat webhook / web form)
 * - GET  /api/v1/reviews (Dashboard review list & rating analytics)
 * - PATCH /api/v1/reviews/:id/moderate (Moderate: APPROVE / REJECT / FLAG)
 * - GET  /api/v1/reviews/settings (Get auto review prompt settings)
 * - PUT  /api/v1/reviews/settings (Update auto review prompt settings)
 * - POST /api/v1/reviews/orders/:orderId/request (Dispatch manual review prompt)
 * - POST /api/v1/reviews/process-delivered (Trigger delivered orders review batch)
 */

import { Router } from "express";
import { reviewsController } from "./reviews.controller";
import { requireAuth } from "../../core/middlewares/auth.middleware";
import { requireTenantContext } from "../../core/middlewares/tenant.middleware";
import { requireRole } from "../../core/middlewares/rbac.middleware";

export const reviewsRouter = Router();

// Public routes for storefront
reviewsRouter.get(
  "/public/:tenantId/:productId",
  (req, res, next) => reviewsController.getPublicProductReviews(req, res, next)
);

// Review submission (accessible by webhook/authenticated customers)
reviewsRouter.post(
  "/submit",
  requireAuth,
  requireTenantContext,
  (req, res, next) => reviewsController.submitReview(req, res, next)
);

// Dashboard moderation routes
reviewsRouter.use(requireAuth, requireTenantContext, requireRole("ADMIN", "OWNER", "STAFF"));

reviewsRouter.get(
  "/",
  (req, res, next) => reviewsController.getReviews(req, res, next)
);

reviewsRouter.patch(
  "/:id/moderate",
  (req, res, next) => reviewsController.moderateReview(req, res, next)
);

reviewsRouter.get(
  "/settings",
  (req, res, next) => reviewsController.getSettings(req, res, next)
);

reviewsRouter.put(
  "/settings",
  (req, res, next) => reviewsController.updateSettings(req, res, next)
);

reviewsRouter.post(
  "/orders/:orderId/request",
  (req, res, next) => reviewsController.sendReviewRequest(req, res, next)
);

reviewsRouter.post(
  "/process-delivered",
  (req, res, next) => reviewsController.processDeliveredOrders(req, res, next)
);
