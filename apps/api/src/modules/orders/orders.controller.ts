/**
 * orders.controller.ts — Order API Controller
 */

import { Request, Response, NextFunction } from "express";
import { ordersService } from "./orders.service";
import {
  CreateOrderSchema,
  OrderQuerySchema,
  UpdateOrderStatusSchema,
  VerifyCallSchema,
} from "./orders.schema";

export class OrdersController {
  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = CreateOrderSchema.parse(req.body);
      const created = await ordersService.createOrder({
        tenantId: req.tenantId!,
        userId: req.user?.userId,
        customerName: validated.customerName,
        customerPhone: validated.customerPhone,
        customerAddress: validated.customerAddress,
        district: validated.district,
        thana: validated.thana,
        items: validated.items,
        advancePaid: validated.advancePaid,
        channel: validated.channel,
        correlationId: req.correlationId,
      });

      return res.status(201).json({
        success: true,
        data: created,
        meta: {
          correlationId: req.correlationId,
          timestamp: new Date().toISOString(),
        },
      });
    } catch (error) {
      return next(error);
    }
  }

  async list(req: Request, res: Response, next: NextFunction) {
    try {
      const query = OrderQuerySchema.parse(req.query);
      const result = await ordersService.listOrders(
        req.tenantId!,
        query.page,
        query.limit,
        query.status,
        query.phone,
        query.channel,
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

  async getOne(req: Request, res: Response, next: NextFunction) {
    try {
      const order = await ordersService.getOrderById(req.tenantId!, req.params.id);

      return res.status(200).json({
        success: true,
        data: order,
        meta: {
          correlationId: req.correlationId,
          timestamp: new Date().toISOString(),
        },
      });
    } catch (error) {
      return next(error);
    }
  }

  async updateStatus(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = UpdateOrderStatusSchema.parse(req.body);
      const updated = await ordersService.updateStatus(
        req.tenantId!,
        req.params.id,
        validated.status,
        req.user?.userId,
        validated.rtoReason,
        validated.note,
        req.correlationId
      );

      return res.status(200).json({
        success: true,
        data: updated,
        meta: {
          correlationId: req.correlationId,
          timestamp: new Date().toISOString(),
        },
      });
    } catch (error) {
      return next(error);
    }
  }

  async logCall(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = VerifyCallSchema.parse(req.body);
      const result = await ordersService.logCallOutcome(
        req.tenantId!,
        req.params.id,
        req.user?.userId,
        validated.outcome,
        validated.notes,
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
}

export const ordersController = new OrdersController();

