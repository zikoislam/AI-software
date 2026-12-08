/**
 * logger.ts — Structured JSON Logger with Winston
 *
 * Emits JSON logs with correlationId, tenantId, service, level, and timestamp.
 * Phase 0 — Core Logging
 */

import winston from "winston";
import { isProduction } from "../config/env";

const { combine, timestamp, json, colorize, printf, errors } = winston.format;

// Development human-readable console formatter
const devConsoleFormat = printf(({ level, message, timestamp, correlationId, tenantId, ...meta }) => {
  const cid = correlationId ? ` [cid:${correlationId}]` : "";
  const tid = tenantId ? ` [tid:${tenantId}]` : "";
  const metaStr = Object.keys(meta).length ? `\n${JSON.stringify(meta, null, 2)}` : "";
  return `${timestamp} [${level}]${cid}${tid}: ${message}${metaStr}`;
});

export const logger = winston.createLogger({
  level: isProduction ? "info" : "debug",
  defaultMeta: { service: "api-gateway" },
  format: combine(
    errors({ stack: true }),
    timestamp({ format: "YYYY-MM-DD HH:mm:ss.SSS" }),
    json()
  ),
  transports: [
    new winston.transports.Console({
      format: isProduction
        ? combine(timestamp(), json())
        : combine(
            colorize({ all: true }),
            timestamp({ format: "HH:mm:ss" }),
            devConsoleFormat
          ),
    }),
  ],
});

