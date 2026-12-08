/**
 * env.ts — Zod-validated environment variable parser
 *
 * ALL required secrets are enforced at startup.
 * If any variable is missing or invalid, the process exits with a clear error.
 *
 * Phase 0 — Core Config
 */

import { z } from "zod";
import dotenv from "dotenv";
import path from "path";

// Load .env from multiple candidate locations (apps/api/.env or root .env)
const rootEnvPath = path.resolve(process.cwd(), "../../.env");
const localCwdEnvPath = path.resolve(process.cwd(), ".env");
const fileRelativeEnvPath = path.resolve(__dirname, "../../../../../.env");

dotenv.config({ path: localCwdEnvPath });
dotenv.config({ path: rootEnvPath });
dotenv.config({ path: fileRelativeEnvPath });

// Treat empty-string env vars as absent (compose may pass "" for unset optional secrets)
const emptyToUndefined = <T extends z.ZodTypeAny>(schema: T) =>
  z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? undefined : v), schema.optional());

// ---------------------------------------------------------------------------
// Schema Definition
// ---------------------------------------------------------------------------
const EnvSchema = z.object({
  // App
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  PORT: z.coerce.number().int().positive().default(5000),
  CORS_ORIGIN: z.string().url("CORS_ORIGIN must be a valid URL"),

  // SQL Server 2022
  DATABASE_HOST: z.string().min(1, "DATABASE_HOST is required"),
  DATABASE_PORT: z.coerce.number().int().positive().default(1433),
  DATABASE_NAME: z.string().min(1, "DATABASE_NAME is required"),
  DATABASE_USER: z.string().min(1, "DATABASE_USER is required"),
  DATABASE_SA_PASSWORD: z.string().min(8, "DATABASE_SA_PASSWORD must be at least 8 chars"),

  // Redis 7
  REDIS_HOST: z.string().min(1, "REDIS_HOST is required"),
  REDIS_PORT: z.coerce.number().int().positive().default(6379),
  REDIS_PASSWORD: z.string().min(1, "REDIS_PASSWORD is required"),

  // Qdrant
  QDRANT_URL: z.string().url("QDRANT_URL must be a valid URL"),

  // JWT
  JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters"),
  JWT_REFRESH_SECRET: z.string().min(32, "JWT_REFRESH_SECRET must be at least 32 characters"),
  JWT_ACCESS_EXPIRES_IN: z.string().default("15m"),
  JWT_REFRESH_EXPIRES_IN: z.string().default("7d"),

  // Meta (Facebook/WhatsApp Business API)
  META_APP_SECRET: z.string().min(1, "META_APP_SECRET is required"),
  META_VERIFY_TOKEN: z.string().min(1, "META_VERIFY_TOKEN is required"),

  // Integrations / Channel token encryption (AES-256-GCM key material; base64/hex/passphrase)
  INTEGRATIONS_TOKEN_ENCRYPTION_KEY: emptyToUndefined(z.string().min(16)),

  // WhatsApp approved template for out-of-24h customer service window auto-replies
  WHATSAPP_AUTO_REPLY_TEMPLATE: emptyToUndefined(z.string().min(1)),
  WHATSAPP_AUTO_REPLY_TEMPLATE_LANGUAGE: z.string().min(2).default("en"),

  // Optional: public app URL for webhook callback display
  APP_PUBLIC_URL: emptyToUndefined(z.string().url()),
});

// ---------------------------------------------------------------------------
// Validation — Exit process immediately if env is invalid
// ---------------------------------------------------------------------------
const _parsed = EnvSchema.safeParse(process.env);

if (!_parsed.success) {
  const formatted = _parsed.error.format();
  console.error("❌ [ENV] Environment variable validation failed:");
  console.error(JSON.stringify(formatted, null, 2));
  process.exit(1);
}

export const env = _parsed.data;

// ---------------------------------------------------------------------------
// Derived convenience values
// ---------------------------------------------------------------------------
export const isProduction = env.NODE_ENV === "production";
export const isDevelopment = env.NODE_ENV === "development";
export const isTest = env.NODE_ENV === "test";

