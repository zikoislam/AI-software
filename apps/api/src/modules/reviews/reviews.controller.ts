/**
 * reviews.controller.ts — Post-Delivery Rating & Review Controller
 */

import { Request, Response, NextFunction } from "express";
import { reviewsService } from "./reviews.service";
import {
  SubmitReviewSchema,
  ModerateReviewSchema,
  UpdateReviewSettingsSchema,
  TriggerReviewRequestSchema,
} from "./reviews.schema";

export class ReviewsController {
  async getReviews(req: Request, res: Response, next: NextFunction) {
    try {
      const status = typeof req.query.status === "string" ? req.query.status : undefined;
      const rating = req.query.rating ? Number(req.query.rating) : undefined;
      const search = typeof req.query.search === "string" ? req.query.search : undefined;
      const page = req.query.page ? Number(req.query.page) : undefined;
      const limit = req.query.limit ? Number(req.query.limit) : undefined;

      const result = await reviewsService.getReviews(req.tenantId!, {
        status,
        rating,
        search,
        page,
        limit,
      });

      return res.status(200).json({
        success: true,
        data: result,
        pagination: result.pagination,
        meta: {
          correlationId: req.correlationId,
          timestamp: new Date().toISOString(),
        },
      });
    } catch (error) {
      return next(error);
    }
  }

  async submitReview(req: Request, res: Response, next: NextFunction) {
    try {
      const payload = SubmitReviewSchema.parse(req.body);
      const result = await reviewsService.submitReview(req.tenantId!, payload);
      return res.status(201).json({
        success: true,
        data: result,
        meta: {
          correlationId: req.correlationId,
          timestamp: new Date().toISOString(),
        },
      });
    } catch (error) {
      return next(error);
    }
  }

  async moderateReview(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const payload = ModerateReviewSchema.parse(req.body);
      const result = await reviewsService.moderateReview(req.tenantId!, id, payload.status);
      return res.status(200).json({
        success: true,
        data: result,
        meta: {
          correlationId: req.correlationId,
          timestamp: new Date().toISOString(),
        },
      });
    } catch (error) {
      return next(error);
    }
  }

  async getSettings(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await reviewsService.getSettings(req.tenantId!);
      return res.status(200).json({
        success: true,
        data: result,
        meta: {
          correlationId: req.correlationId,
          timestamp: new Date().toISOString(),
        },
      });
    } catch (error) {
      return next(error);
    }
  }

  async updateSettings(req: Request, res: Response, next: NextFunction) {
    try {
      const payload = UpdateReviewSettingsSchema.parse(req.body);
      const result = await reviewsService.updateSettings(req.tenantId!, payload);
      return res.status(200).json({
        success: true,
        data: result,
        meta: {
          correlationId: req.correlationId,
          timestamp: new Date().toISOString(),
        },
      });
    } catch (error) {
      return next(error);
    }
  }

  async sendReviewRequest(req: Request, res: Response, next: NextFunction) {
    try {
      const { orderId } = req.params;
      const payload = TriggerReviewRequestSchema.parse(req.body);
      const result = await reviewsService.sendReviewRequest(req.tenantId!, orderId, payload.channel);
      return res.status(200).json({
        success: true,
        data: result,
        meta: {
          correlationId: req.correlationId,
          timestamp: new Date().toISOString(),
        },
      });
    } catch (error) {
      return next(error);
    }
  }

  async processDeliveredOrders(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await reviewsService.processDeliveredOrdersForReviewRequests(req.tenantId);
      return res.status(200).json({
        success: true,
        data: result,
        meta: {
          correlationId: req.correlationId,
          timestamp: new Date().toISOString(),
        },
      });
    } catch (error) {
      return next(error);
    }
  }

  async getPublicProductReviews(req: Request, res: Response, next: NextFunction) {
    try {
      const { tenantId, productId } = req.params;
      const result = await reviewsService.getPublicProductReviews(tenantId, productId);
      return res.status(200).json({
        success: true,
        data: result,
        meta: {
          correlationId: req.correlationId,
          timestamp: new Date().toISOString(),
        },
      });
    } catch (error) {
      return next(error);
    }
  }
}

export const reviewsController = new ReviewsController();
