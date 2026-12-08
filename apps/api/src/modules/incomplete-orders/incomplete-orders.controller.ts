/**
 * incomplete-orders.controller.ts — Incomplete Orders & Recovery Controller
 */

import { Request, Response, NextFunction } from "express";
import { incompleteOrdersService } from "./incomplete-orders.service";
import {
  CaptureIncompleteOrderSchema,
  UpdateIncompleteSettingsSchema,
  DispatchRecoveryMessageSchema,
} from "./incomplete-orders.schema";

export class IncompleteOrdersController {
  async getIncompleteOrders(req: Request, res: Response, next: NextFunction) {
    try {
      const status = typeof req.query.status === "string" ? req.query.status : undefined;
      const page = req.query.page ? Number(req.query.page) : undefined;
      const limit = req.query.limit ? Number(req.query.limit) : undefined;

      const result = await incompleteOrdersService.getIncompleteOrders(req.tenantId!, {
        status,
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

  async captureIncompleteOrder(req: Request, res: Response, next: NextFunction) {
    try {
      const payload = CaptureIncompleteOrderSchema.parse(req.body);
      const result = await incompleteOrdersService.captureIncompleteOrder(req.tenantId!, payload);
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

  async getSettings(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await incompleteOrdersService.getSettings(req.tenantId!);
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
      const payload = UpdateIncompleteSettingsSchema.parse(req.body);
      const result = await incompleteOrdersService.updateSettings(req.tenantId!, payload);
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

  async dispatchRecoveryMessage(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const payload = DispatchRecoveryMessageSchema.parse(req.body);
      const result = await incompleteOrdersService.dispatchRecoveryMessage(
        req.tenantId!,
        id,
        payload.stage,
        payload.customMessage
      );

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

  async processScheduledRecoveries(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await incompleteOrdersService.processScheduledRecoveries(req.tenantId);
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

export const incompleteOrdersController = new IncompleteOrdersController();
