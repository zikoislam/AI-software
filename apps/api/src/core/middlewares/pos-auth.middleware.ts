/**
 * pos-auth.middleware.ts — POS Terminal Scoped Authentication Middleware
 *
 * Implements:
 * 1. Enforces x-client-version header (minimum version required)
 * 2. Validates x-tenant-pos-key (SHA-256 hashed lookup, parameterized)
 * 3. Injects req.tenantId and synthetic POS user context
 * 4. Updates PosApiKeys.LastUsedAt on successful auth (best-effort)
 */

import crypto from "crypto";
import { Request, Response, NextFunction } from "express";
import sql from "mssql";
import { getDbPool } from "../../database/connection";
import { AuthenticationError, ValidationError } from "../errors/app.error";
import { UpgradeRequiredError } from "../errors/upgrade.error";
import { logger } from "../utils/logger";

const MINIMUM_POS_CLIENT_VERSION = "2.0.0";

function compareVersions(v1: string, v2: string): number {
  const parts1 = v1.split(".").map((n) => Number(n));
  const parts2 = v2.split(".").map((n) => Number(n));
  for (let i = 0; i < Math.max(parts1.length, parts2.length); i++) {
    const p1 = Number.isFinite(parts1[i]) ? parts1[i] : 0;
    const p2 = Number.isFinite(parts2[i]) ? parts2[i] : 0;
    if (p1 > p2) return 1;
    if (p1 < p2) return -1;
  }
  return 0;
}

export async function requirePosAuth(req: Request, _res: Response, next: NextFunction) {
  try {
    // 1. Client Version Check (required for production POS sync hardening)
    const clientVersionHeader = req.headers["x-client-version"];
    const clientVersion = Array.isArray(clientVersionHeader) ? clientVersionHeader[0] : clientVersionHeader;
    if (!clientVersion || typeof clientVersion !== "string" || clientVersion.trim().length === 0) {
      throw new ValidationError(
        "x-client-version header is required",
        "MISSING_CLIENT_VERSION"
      );
    }
    if (compareVersions(clientVersion.trim(), MINIMUM_POS_CLIENT_VERSION) < 0) {
      throw new UpgradeRequiredError(
        `POS terminal client version '${clientVersion}' is outdated. Minimum required: '${MINIMUM_POS_CLIENT_VERSION}'.`
      );
    }

    // 2. POS API Key Check
    const posKeyHeader = req.headers["x-tenant-pos-key"];
    const posKey = Array.isArray(posKeyHeader) ? posKeyHeader[0] : posKeyHeader;
    if (!posKey || typeof posKey !== "string" || !posKey.startsWith("pos_live_")) {
      throw new AuthenticationError("Missing or invalid x-tenant-pos-key header", "INVALID_POS_KEY");
    }

    const keyHash = crypto.createHash("sha256").update(posKey).digest("hex");
    const pool = await getDbPool();
    const request = pool.request();
    request.input("KeyHash", sql.NVarChar(255), keyHash);
    request.input("BypassOn", sql.Bit, 1);
    request.input("BypassOff", sql.Bit, 0);

    const result = await request.query(`
      EXEC sp_set_session_context @key = N'BypassRLS', @value = @BypassOn;

      SELECT k.Id, k.TenantId, k.Label, k.IsActive, t.IsActive AS TenantActive
      FROM dbo.PosApiKeys k
      INNER JOIN dbo.Tenants t ON k.TenantId = t.Id
      WHERE k.KeyHash = @KeyHash;

      EXEC sp_set_session_context @key = N'BypassRLS', @value = @BypassOff;
    `);

    // The batch returns result sets; first SELECT result is usually recordset
    const rows =
      result.recordset && result.recordset.length
        ? result.recordset
        : (((result.recordsets as any)?.[0] as any[]) || []);
    if (rows.length === 0 || !rows[0].IsActive || !rows[0].TenantActive) {
      throw new AuthenticationError("Invalid or revoked POS API key", "INVALID_POS_KEY");
    }

    const keyRecord = rows[0];
    req.tenantId = keyRecord.TenantId;
    req.user = {
      userId: `pos_terminal_${keyRecord.Id}`,
      tenantId: keyRecord.TenantId,
      role: "OPS",
    };

    // 3. Best-effort key usage tracking (does not block auth if it fails)
    void (async () => {
      try {
        const upd = pool.request();
        upd.input("KeyId", sql.UniqueIdentifier, keyRecord.Id);
        upd.input("TenantId", sql.UniqueIdentifier, keyRecord.TenantId);
        upd.input("BypassOn", sql.Bit, 1);
        upd.input("BypassOff", sql.Bit, 0);
        await upd.query(`
          EXEC sp_set_session_context @key = N'BypassRLS', @value = @BypassOn;
          UPDATE dbo.PosApiKeys
          SET LastUsedAt = SYSUTCDATETIME()
          WHERE Id = @KeyId AND TenantId = @TenantId;
          EXEC sp_set_session_context @key = N'BypassRLS', @value = @BypassOff;
        `);
      } catch (e: any) {
        logger.warn("Failed to update PosApiKeys.LastUsedAt", { error: e?.message, keyId: keyRecord.Id });
      }
    })();

    next();
  } catch (error) {
    next(error);
  }
}

