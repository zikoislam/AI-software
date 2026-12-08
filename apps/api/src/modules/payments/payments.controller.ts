/**
 * payments.controller.ts — MFS Transactions & Reconciliation Controller
 */

import { Request, Response, NextFunction } from "express";
import { paymentsService } from "./payments.service";
import { MfsQuerySchema, ManualMatchSchema } from "./payments.schema";

export class PaymentsController {
  async list(req: Request, res: Response, next: NextFunction) {
    try {
      const query = MfsQuerySchema.parse(req.query);
      const result = await paymentsService.listTransactions(
        req.tenantId!,
        query.page,
        query.limit,
        query.status,
        query.gateway,
        query.trxId,
        query.senderPhone,
        query.search
      );

      return res.status(200).json({
        success: true,
        data: result.items,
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

  async manualMatch(req: Request, res: Response, next: NextFunction) {
    try {
      const body = ManualMatchSchema.parse(req.body);
      const result = await paymentsService.manualMatch(
        req.tenantId!,
        body.transactionId,
        body.orderId,
        req.user?.userId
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
}

export const paymentsController = new PaymentsController();

