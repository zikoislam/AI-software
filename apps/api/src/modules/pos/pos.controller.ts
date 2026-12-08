/**
 * pos.controller.ts — POS Key Management and Offline Sync Controller
 */

import { Request, Response, NextFunction } from "express";
import { posService } from "./pos.service";
import { CreatePosKeySchema, PosSyncSchema } from "./pos.schema";

export class PosController {
  async generateKey(req: Request, res: Response, next: NextFunction) {
    try {
      const data = CreatePosKeySchema.parse(req.body);
      const result = await posService.generateKey(req.tenantId!, data.label);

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

  async listKeys(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await posService.listKeys(req.tenantId!);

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

  async revokeKey(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await posService.revokeKey(req.tenantId!, req.params.id);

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

  async syncSale(req: Request, res: Response, next: NextFunction) {
    try {
      const data = PosSyncSchema.parse(req.body);
      const idemHeader = req.headers["x-idempotency-key"];
      const clientVersionHeader = req.headers["x-client-version"];
      const idempotencyKey = Array.isArray(idemHeader) ? idemHeader[0] : idemHeader;
      const clientVersion = Array.isArray(clientVersionHeader) ? clientVersionHeader[0] : clientVersionHeader;

      const result = await posService.syncSale({
        ...data,
        tenantId: req.tenantId!,
        idempotencyKey,
        clientVersion: clientVersion as string | undefined,
        posKeyActor: req.user?.userId,
        correlationId: req.correlationId,
      });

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

export const posController = new PosController();

