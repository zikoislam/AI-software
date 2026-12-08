/**
 * integrations.controller.ts — Channel Integrations Controller
 */

import { Request, Response, NextFunction } from "express";
import { integrationsService } from "./integrations.service";
import {
  ConnectChannelSchema,
  ToggleChannelSchema,
  UpdateChannelSchema,
  RotateChannelTokenSchema,
  ValidateChannelTokenSchema,
  ListChannelsQuerySchema,
  AuditQuerySchema,
} from "./integrations.schema";

function actor(req: Request) {
  return {
    userId: req.user?.userId,
    ip: (req.headers["x-forwarded-for"] as string)?.split(",")[0]?.trim() || req.ip || null,
    correlationId: req.correlationId || null,
  };
}

export class IntegrationsController {
  async getWebhookInfo(req: Request, res: Response, next: NextFunction) {
    try {
      const host = req.get("host") || "localhost:5000";
      const protocol = req.protocol === "https" || req.get("x-forwarded-proto") === "https" ? "https" : "http";
      const data = await integrationsService.getWebhookInfo(host, protocol);
      return res.status(200).json({
        success: true,
        data,
        meta: { correlationId: req.correlationId, timestamp: new Date().toISOString() },
      });
    } catch (error) {
      return next(error);
    }
  }

  async listChannels(req: Request, res: Response, next: NextFunction) {
    try {
      const query = ListChannelsQuerySchema.parse(req.query);
      const result = await integrationsService.listChannels(req.tenantId!, query);
      return res.status(200).json({
        success: true,
        data: result.items,
        pagination: result.pagination,
        meta: { correlationId: req.correlationId, timestamp: new Date().toISOString() },
      });
    } catch (error) {
      return next(error);
    }
  }

  async getChannel(req: Request, res: Response, next: NextFunction) {
    try {
      const channel = await integrationsService.getChannel(req.tenantId!, req.params.id);
      return res.status(200).json({
        success: true,
        data: channel,
        meta: { correlationId: req.correlationId, timestamp: new Date().toISOString() },
      });
    } catch (error) {
      return next(error);
    }
  }

  async connectChannel(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = ConnectChannelSchema.parse(req.body);
      const channel = await integrationsService.connectChannel(req.tenantId!, validated, actor(req));
      return res.status(201).json({
        success: true,
        data: channel,
        meta: { correlationId: req.correlationId, timestamp: new Date().toISOString() },
      });
    } catch (error) {
      return next(error);
    }
  }

  async updateChannel(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = UpdateChannelSchema.parse(req.body);
      const channel = await integrationsService.updateChannel(req.tenantId!, req.params.id, validated, actor(req));
      return res.status(200).json({
        success: true,
        data: channel,
        meta: { correlationId: req.correlationId, timestamp: new Date().toISOString() },
      });
    } catch (error) {
      return next(error);
    }
  }

  async toggleChannel(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = ToggleChannelSchema.parse(req.body);
      const result = await integrationsService.toggleChannel(req.tenantId!, req.params.id, validated.isActive, actor(req));
      return res.status(200).json({
        success: true,
        data: result,
        meta: { correlationId: req.correlationId, timestamp: new Date().toISOString() },
      });
    } catch (error) {
      return next(error);
    }
  }

  async rotateToken(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = RotateChannelTokenSchema.parse(req.body);
      const result = await integrationsService.rotateToken(
        req.tenantId!, req.params.id, validated.pageAccessToken, !!validated.validateToken, actor(req)
      );
      return res.status(200).json({
        success: true,
        data: result,
        meta: { correlationId: req.correlationId, timestamp: new Date().toISOString() },
      });
    } catch (error) {
      return next(error);
    }
  }

  async validateToken(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = ValidateChannelTokenSchema.parse(req.body || {});
      const result = await integrationsService.validateChannel(req.tenantId!, req.params.id, validated.pageAccessToken, actor(req));
      return res.status(200).json({
        success: true,
        data: result,
        meta: { correlationId: req.correlationId, timestamp: new Date().toISOString() },
      });
    } catch (error) {
      return next(error);
    }
  }

  async listAudit(req: Request, res: Response, next: NextFunction) {
    try {
      const query = AuditQuerySchema.parse(req.query);
      const result = await integrationsService.listAudit(req.tenantId!, req.params.id, query);
      return res.status(200).json({
        success: true,
        data: result.items,
        pagination: result.pagination,
        meta: { correlationId: req.correlationId, timestamp: new Date().toISOString() },
      });
    } catch (error) {
      return next(error);
    }
  }

  async deleteChannel(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await integrationsService.deleteChannel(req.tenantId!, req.params.id, actor(req));
      return res.status(200).json({
        success: true,
        data: result,
        meta: { correlationId: req.correlationId, timestamp: new Date().toISOString() },
      });
    } catch (error) {
      return next(error);
    }
  }
}

export const integrationsController = new IntegrationsController();


