/**
 * due.controller.ts — Courier Receivables & Customer Due Controller
 */

import { Request, Response, NextFunction } from "express";
import { dueService } from "./due.service";
import {
  CreateCustomerDueSchema,
  RecordDuePaymentSchema,
  SettleCourierConsignmentsSchema,
  SendDueReminderSchema,
} from "./due.schema";

export class DueController {
  async getCourierReceivables(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await dueService.getCourierReceivables(req.tenantId!);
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

  async settleCourierConsignments(req: Request, res: Response, next: NextFunction) {
    try {
      const payload = SettleCourierConsignmentsSchema.parse(req.body);
      const result = await dueService.settleCourierConsignments(req.tenantId!, payload);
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

  async getCustomerDues(req: Request, res: Response, next: NextFunction) {
    try {
      const status = typeof req.query.status === "string" ? req.query.status : undefined;
      const search = typeof req.query.search === "string" ? req.query.search : undefined;

      const result = await dueService.getCustomerDues(req.tenantId!, status, search);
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

  async createCustomerDue(req: Request, res: Response, next: NextFunction) {
    try {
      const payload = CreateCustomerDueSchema.parse(req.body);
      const result = await dueService.createCustomerDue(req.tenantId!, payload);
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

  async recordCustomerPayment(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const payload = RecordDuePaymentSchema.parse(req.body);
      const result = await dueService.recordCustomerPayment(req.tenantId!, id, payload);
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

  async sendDueReminder(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const payload = SendDueReminderSchema.parse(req.body);
      const result = await dueService.sendDueReminder(req.tenantId!, id, payload.channel);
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

export const dueController = new DueController();
