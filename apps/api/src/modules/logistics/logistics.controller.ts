/**
 * logistics.controller.ts — Logistics & Thermal Label Controller
 */

import { Request, Response, NextFunction } from "express";
import { logisticsService } from "./logistics.service";
import { generateThermalLabelsPdf } from "./label.generator";
import {
  DispatchOrderSchema,
  BulkDispatchSchema,
  BulkLabelsSchema,
  ManifestQuerySchema,
} from "./logistics.schema";

export class LogisticsController {
  async dispatch(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = DispatchOrderSchema.parse(req.body);
      const result = await logisticsService.dispatchOrder(
        req.tenantId!,
        validated.orderId,
        validated.courierName,
        validated.weightKg,
        validated.specialInstruction,
        req.correlationId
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

  async bulkDispatch(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = BulkDispatchSchema.parse(req.body);
      const result = await logisticsService.dispatchOrdersBulk(
        req.tenantId!,
        validated.orderIds,
        validated.courierName,
        validated.weightKg,
        validated.specialInstruction,
        req.correlationId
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

  async bulkLabels(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = BulkLabelsSchema.parse(req.body);
      const labels = await logisticsService.getLabelsData(req.tenantId!, validated.orderIds);

      // Streams PDF directly to response
      generateThermalLabelsPdf(labels, res);
    } catch (error) {
      return next(error);
    }
  }

  async singleLabel(req: Request, res: Response, next: NextFunction) {
    try {
      const orderId = req.params.orderId;
      const labels = await logisticsService.getLabelsData(req.tenantId!, [orderId]);
      if (!labels || labels.length === 0) {
        return res.status(404).json({ success: false, error: "Order not found or no label data available" });
      }

      // Streams PDF directly to response
      generateThermalLabelsPdf(labels, res);
    } catch (error) {
      return next(error);
    }
  }

  async getManifest(req: Request, res: Response, next: NextFunction) {
    try {
      const query = ManifestQuerySchema.parse(req.query);
      const manifest = await logisticsService.getManifest(
        req.tenantId!,
        query.date,
        query.courier
      );

      return res.status(200).json({
        success: true,
        data: manifest,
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

export const logisticsController = new LogisticsController();

