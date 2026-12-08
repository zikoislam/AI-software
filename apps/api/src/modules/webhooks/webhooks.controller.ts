/**
 * webhooks.controller.ts — Webhook Ingestion Controller
 */

import { Request, Response, NextFunction } from "express";
import { webhooksService } from "./webhooks.service";
import {
  MetaWebhookQuerySchema,
  MfsSmsWebhookSchema,
  CourierWebhookSchema,
} from "./webhooks.schema";

export class WebhooksController {
  /**
   * GET /api/v1/webhooks/meta (Meta Verification Handshake)
   */
  async metaHandshake(req: Request, res: Response, next: NextFunction) {
    try {
      const query = MetaWebhookQuerySchema.parse(req.query);
      const challenge = await webhooksService.verifyMetaHandshake(
        query["hub.mode"],
        query["hub.verify_token"],
        query["hub.challenge"]
      );
      return res.status(200).send(challenge);
    } catch (error) {
      return next(error);
    }
  }

  /**
   * POST /api/v1/webhooks/meta (Inbound Facebook & WhatsApp Events)
   * High-throughput SLA: Must acknowledge < 200ms
   */
  async metaIngest(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await webhooksService.ingestMetaWebhook(req.body);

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

  /**
   * POST /api/v1/webhooks/mfs/sms (Android SMS Listener)
   */
  async mfsSmsIngest(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = MfsSmsWebhookSchema.parse(req.body);
      const result = await webhooksService.ingestMfsSms(
        validated.sender,
        validated.message,
        validated.receivedAt,
        validated.tenantId,
        validated.gatewayHint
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

  /**
   * POST /api/v1/webhooks/courier/:provider (Steadfast, Pathao, RedX Updates)
   */
  async courierIngest(req: Request, res: Response, next: NextFunction) {
    try {
      const validated = CourierWebhookSchema.parse(req.body);
      const result = await webhooksService.updateCourierStatus(
        req.params.provider,
        validated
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

export const webhooksController = new WebhooksController();

