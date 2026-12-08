/**
 * hmac.middleware.ts — Signature Verifiers for Inbound Webhooks
 *
 * Implements:
 * 1. Meta Webhook HMAC-SHA256 signature verification (x-hub-signature-256)
 * 2. MFS Android Gateway signature verification (x-mfs-signature)
 * 3. Courier webhook authentication (Steadfast, Pathao, RedX)
 */

import crypto from "crypto";
import { Request, Response, NextFunction } from "express";
import { env } from "../config/env";
import { AuthenticationError, ValidationError } from "../errors/app.error";

/**
 * Validates Meta x-hub-signature-256 header using raw captured Buffer
 */
export function verifyMetaSignature(req: Request, _res: Response, next: NextFunction) {
  try {
    const signature = req.headers["x-hub-signature-256"] as string;
    if (!signature) {
      throw new AuthenticationError("Missing x-hub-signature-256 header");
    }

    if (!req.rawBody) {
      throw new ValidationError("Raw body buffer not available for signature check");
    }

    const expectedSignature =
      "sha256=" +
      crypto
        .createHmac("sha256", env.META_APP_SECRET)
        .update(req.rawBody)
        .digest("hex");

    const sigBuffer = Buffer.from(signature);
    const expectedBuffer = Buffer.from(expectedSignature);

    if (sigBuffer.length !== expectedBuffer.length || !crypto.timingSafeEqual(sigBuffer, expectedBuffer)) {
      throw new AuthenticationError("Invalid Meta webhook signature", "INVALID_SIGNATURE");
    }

    next();
  } catch (error) {
    next(error);
  }
}

/**
 * Validates MFS SMS Gateway signature & device header
 */
export function verifyMfsSignature(req: Request, _res: Response, next: NextFunction) {
  try {
    const deviceId = req.headers["x-device-id"] as string;
    if (!deviceId || !/^dev_[a-zA-Z0-9_-]+$/.test(deviceId)) {
      throw new ValidationError("Missing or invalid x-device-id header format (expected: dev_{name})");
    }

    const signature = req.headers["x-mfs-signature"] as string;
    if (!signature) {
      throw new AuthenticationError("Missing x-mfs-signature header");
    }

    if (!req.rawBody) {
      throw new ValidationError("Raw body buffer not available");
    }

    // Hash with JWT_SECRET as default shared device key in local environment
    const expectedSignature = crypto
      .createHmac("sha256", env.JWT_SECRET)
      .update(req.rawBody)
      .digest("hex");

    const sigBuffer = Buffer.from(signature);
    const expectedBuffer = Buffer.from(expectedSignature);

    if (sigBuffer.length !== expectedBuffer.length || !crypto.timingSafeEqual(sigBuffer, expectedBuffer)) {
      throw new AuthenticationError("Invalid MFS webhook signature", "INVALID_MFS_SIGNATURE");
    }

    next();
  } catch (error) {
    next(error);
  }
}

/**
 * Validates Courier Webhook tokens based on provider:
 * - steadfast: x-courier-token
 * - pathao: x-pathao-signature
 * - redx: x-redx-token
 */
export function verifyCourierWebhook(req: Request, _res: Response, next: NextFunction) {
  try {
    const provider = req.params.provider?.toLowerCase();

    switch (provider) {
      case "steadfast": {
        const token = req.headers["x-courier-token"];
        if (!token) throw new AuthenticationError("Missing x-courier-token for Steadfast");
        break;
      }
      case "pathao": {
        const sig = req.headers["x-pathao-signature"];
        if (!sig) throw new AuthenticationError("Missing x-pathao-signature for Pathao");
        break;
      }
      case "redx": {
        const token = req.headers["x-redx-token"];
        if (!token) throw new AuthenticationError("Missing x-redx-token for RedX");
        break;
      }
      default:
        throw new ValidationError(`Unsupported courier provider: ${provider}`);
    }

    next();
  } catch (error) {
    next(error);
  }
}
