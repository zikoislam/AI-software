/**
 * webhooks.routes.ts — Webhook Ingestion Router
 *
 * Implements Api-spec.md §3.2
 */

import { Router } from "express";
import { webhooksController } from "./webhooks.controller";
import {
  verifyMetaSignature,
  verifyMfsSignature,
  verifyCourierWebhook,
} from "../../core/middlewares/hmac.middleware";

export const webhooksRouter = Router();

// 1. Meta (Facebook / Instagram / WhatsApp)
webhooksRouter.get("/meta", (req, res, next) =>
  webhooksController.metaHandshake(req, res, next)
);

webhooksRouter.post("/meta", verifyMetaSignature, (req, res, next) =>
  webhooksController.metaIngest(req, res, next)
);

// 2. MFS SMS Gateway
webhooksRouter.post("/mfs/sms", verifyMfsSignature, (req, res, next) =>
  webhooksController.mfsSmsIngest(req, res, next)
);

// 3. Courier Webhooks (Steadfast, Pathao, RedX)
webhooksRouter.post("/courier/:provider", verifyCourierWebhook, (req, res, next) =>
  webhooksController.courierIngest(req, res, next)
);

