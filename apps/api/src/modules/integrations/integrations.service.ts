/**
 * integrations.service.ts — Channel integrations (Facebook/WhatsApp/Instagram)
 * - Encrypted token storage + rotation/validation/test
 * - Channel lifecycle (list/get/update/toggle/delete) with pagination
 * - Audit logging + health metadata
 * - Webhook routing helpers (RLS bypass) with decrypted token access
 */

import crypto from "crypto";
import { getDbPool } from "../../database/connection";
import { ConflictError, NotFoundError, ValidationError } from "../../core/errors/app.error";
import { ConnectChannelInput } from "./integrations.schema";
import { env } from "../../core/config/env";
import { logger } from "../../core/utils/logger";
import { canEncryptTokens, decryptSecret, encryptSecret, maskSecret } from "../../core/utils/crypto";

export type ChannelPlatform = "FACEBOOK" | "WHATSAPP" | "INSTAGRAM";

function nowIso(d?: any): string {
  if (!d) return "";
  try { return new Date(d).toISOString(); } catch { return ""; }
}

function asBool(v: any): boolean {
  return v === true || v === 1 || v === "1";
}

async function safeFetchJson(url: string, init?: any): Promise<{ ok: boolean; status: number; json?: any; text?: string }> {
  const f: any = (globalThis as any).fetch;
  if (typeof f !== "function") {
    return { ok: false, status: 0, text: "fetch_unavailable" };
  }
  try {
    const res = await f(url, init);
    const text = await res.text();
    let json: any = undefined;
    try { json = text ? JSON.parse(text) : undefined; } catch { /* ignore */ }
    return { ok: res.ok, status: res.status, json, text };
  } catch (err: any) {
    return { ok: false, status: 0, text: err?.message || "fetch_failed" };
  }
}

export class IntegrationsService {
  private resolveTokenForStorage(plainToken: string): { plainLegacy: string | null; encrypted: string | null; last4: string } {
    const last4 = plainToken.slice(-4);
    if (canEncryptTokens()) {
      return { plainLegacy: null, encrypted: encryptSecret(plainToken), last4 };
    }
    // Backward-compatible fallback if encryption key is not configured
    return { plainLegacy: plainToken, encrypted: null, last4 };
  }

  private decryptStoredToken(row: any): string | null {
    const enc = row?.PageAccessTokenEnc || row?.pageAccessTokenEnc;
    const dec = decryptSecret(enc);
    if (dec) return dec;
    return row?.PageAccessToken || row?.pageAccessToken || null;
  }

  private mapChannelRow(row: any) {
    const decrypted = this.decryptStoredToken(row);
    const tokenLast4 = row.TokenLast4 || row.tokenLast4 || (decrypted ? String(decrypted).slice(-4) : null);
    return {
      id: row.Id,
      tenantId: row.TenantId,
      platform: row.Platform as ChannelPlatform,
      platformPageId: row.PlatformPageId,
      maskedToken: decrypted ? maskSecret(decrypted) : tokenLast4 ? `******${tokenLast4}` : "******",
      tokenLast4: tokenLast4 || null,
      tokenEncrypted: !!(row.PageAccessTokenEnc || row.pageAccessTokenEnc),
      webhookVerifyToken: row.WebhookVerifyToken,
      isActive: asBool(row.IsActive),
      tokenValidationStatus: row.TokenValidationStatus || "UNKNOWN",
      tokenValidationMessage: row.TokenValidationMessage || null,
      tokenLastValidatedAt: nowIso(row.TokenLastValidatedAt),
      tokenRotatedAt: nowIso(row.TokenRotatedAt),
      lastWebhookAt: nowIso(row.LastWebhookAt),
      lastWebhookEventId: row.LastWebhookEventId || null,
      createdAt: nowIso(row.CreatedAt),
      updatedAt: nowIso(row.UpdatedAt),
    };
  }

  private async writeAudit(params: {
    tenantId: string;
    channelMappingId?: string | null;
    userId?: string | null;
    action: string;
    platform?: string | null;
    platformPageId?: string | null;
    details?: any;
    ipAddress?: string | null;
    correlationId?: string | null;
  }) {
    try {
      const pool = await getDbPool();
      const req = pool.request();
      req.input("TenantId", params.tenantId);
      req.input("ChannelMappingId", params.channelMappingId || null);
      req.input("UserId", params.userId || null);
      req.input("Action", params.action);
      req.input("Platform", params.platform || null);
      req.input("PlatformPageId", params.platformPageId || null);
      req.input("Details", params.details ? JSON.stringify(params.details) : null);
      req.input("IpAddress", params.ipAddress || null);
      req.input("CorrelationId", params.correlationId || null);
      await req.query(`
        EXEC sp_set_session_context @key = N'TenantId', @value = @TenantId;
        IF OBJECT_ID('dbo.ChannelAuditLogs', 'U') IS NOT NULL
        BEGIN
          INSERT INTO dbo.ChannelAuditLogs
            (Id, TenantId, ChannelMappingId, UserId, Action, Platform, PlatformPageId, Details, IpAddress, CorrelationId, CreatedAt)
          VALUES
            (NEWID(), @TenantId, @ChannelMappingId, @UserId, @Action, @Platform, @PlatformPageId, @Details, @IpAddress, @CorrelationId, SYSUTCDATETIME());
        END
      `);
    } catch (err: any) {
      logger.warn("Failed to write channel audit log", { error: err?.message, action: params.action });
    }
  }

  /**
   * Provider-side token validation/test (best-effort, does not throw on remote failure)
   */
  async validateProviderToken(platform: ChannelPlatform, platformPageId: string, accessToken: string) {
    const base = "https://graph.facebook.com/v20.0";
    const token = encodeURIComponent(accessToken);
    let url = "";
    if (platform === "WHATSAPP") {
      url = `${base}/${encodeURIComponent(platformPageId)}?fields=id,display_phone_number,verified_name&access_token=${token}`;
    } else {
      // Facebook Page or Instagram Business/linked asset ID
      url = `${base}/${encodeURIComponent(platformPageId)}?fields=id,name&access_token=${token}`;
    }
    const res = await safeFetchJson(url);
    if (res.ok) {
      return {
        valid: true,
        status: "VALID" as const,
        message: "Token validated successfully",
        provider: res.json || null,
      };
    }
    // Graph errors are usually 400/401/403 with json.error
    const providerMsg = res.json?.error?.message || res.text || "Token validation failed";
    const code = res.json?.error?.code;
    const status = code === 190 ? "EXPIRED" as const : "INVALID" as const;
    return {
      valid: false,
      status,
      message: providerMsg,
      provider: res.json || null,
    };
  }

  async listChannels(tenantId: string, query?: { page?: number; limit?: number; platform?: string; isActive?: boolean; search?: string }) {
    const pool = await getDbPool();
    const page = Math.max(1, Number(query?.page || 1));
    const limit = Math.min(100, Math.max(1, Number(query?.limit || 20)));
    const offset = (page - 1) * limit;

    const req = pool.request();
    req.input("TenantId", tenantId);
    req.input("Platform", query?.platform || null);
    req.input("IsActive", typeof query?.isActive === "boolean" ? (query.isActive ? 1 : 0) : null);
    req.input("Search", query?.search ? `%${query.search}%` : null);
    req.input("Offset", offset);
    req.input("Limit", limit);

    const result = await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantId;

      SELECT
        Id, TenantId, Platform, PlatformPageId, PageAccessToken, PageAccessTokenEnc, TokenLast4,
        WebhookVerifyToken, IsActive, TokenValidationStatus, TokenValidationMessage,
        TokenLastValidatedAt, TokenRotatedAt, LastWebhookAt, LastWebhookEventId, CreatedAt, UpdatedAt
      FROM dbo.TenantPageMappings
      WHERE TenantId = @TenantId
        AND (@Platform IS NULL OR Platform = @Platform)
        AND (@IsActive IS NULL OR IsActive = @IsActive)
        AND (@Search IS NULL OR PlatformPageId LIKE @Search OR WebhookVerifyToken LIKE @Search)
      ORDER BY UpdatedAt DESC, CreatedAt DESC
      OFFSET @Offset ROWS FETCH NEXT @Limit ROWS ONLY;

      SELECT COUNT(1) AS total
      FROM dbo.TenantPageMappings
      WHERE TenantId = @TenantId
        AND (@Platform IS NULL OR Platform = @Platform)
        AND (@IsActive IS NULL OR IsActive = @IsActive)
        AND (@Search IS NULL OR PlatformPageId LIKE @Search OR WebhookVerifyToken LIKE @Search);
    `);

    const recordsets = (result.recordsets || []) as any[];
    const rows = recordsets[0] || result.recordset || [];
    const total = Number(recordsets[1]?.[0]?.total ?? 0);
    const items = rows.map((r: any) => this.mapChannelRow(r));
    return { items, pagination: { page, limit, total, hasMore: offset + items.length < total } };
  }

  async getChannel(tenantId: string, channelId: string) {
    const pool = await getDbPool();
    const req = pool.request();
    req.input("TenantId", tenantId);
    req.input("ChannelId", channelId);
    const result = await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantId;
      SELECT TOP 1
        Id, TenantId, Platform, PlatformPageId, PageAccessToken, PageAccessTokenEnc, TokenLast4,
        WebhookVerifyToken, IsActive, TokenValidationStatus, TokenValidationMessage,
        TokenLastValidatedAt, TokenRotatedAt, LastWebhookAt, LastWebhookEventId, CreatedAt, UpdatedAt
      FROM dbo.TenantPageMappings
      WHERE TenantId = @TenantId AND Id = @ChannelId;
    `);
    if (!result.recordset[0]) throw new NotFoundError("Channel mapping not found", "CHANNEL_NOT_FOUND");
    return this.mapChannelRow(result.recordset[0]);
  }

  async connectChannel(tenantId: string, data: ConnectChannelInput, actor?: { userId?: string; ip?: string | null; correlationId?: string | null }) {
    const pool = await getDbPool();
    const verifyToken = data.webhookVerifyToken || crypto.randomBytes(16).toString("hex");
    const tokenStore = this.resolveTokenForStorage(data.pageAccessToken);

    let validation: any = { status: "UNKNOWN", message: "Token validation skipped", valid: null, provider: null };
    if (data.validateToken) {
      validation = await this.validateProviderToken(data.platform, data.platformPageId, data.pageAccessToken);
      if (!validation.valid) {
        throw new ValidationError(`Provider token validation failed: ${validation.message}`, "CHANNEL_TOKEN_INVALID");
      }
    }

    const req = pool.request();
    req.input("TenantId", tenantId);
    req.input("Platform", data.platform);
    req.input("PlatformPageId", data.platformPageId);
    req.input("PageAccessToken", tokenStore.plainLegacy);
    req.input("PageAccessTokenEnc", tokenStore.encrypted);
    req.input("TokenEncVersion", tokenStore.encrypted ? 1 : 0);
    req.input("TokenLast4", tokenStore.last4);
    req.input("WebhookVerifyToken", verifyToken);
    req.input("TokenValidationStatus", validation.status || "UNKNOWN");
    req.input("TokenValidationMessage", validation.message || null);
    req.input("ValidateFlag", data.validateToken ? 1 : 0);
    req.input("ConnectedByUserId", actor?.userId || null);

    try {
      const result = await req.query(`
        EXEC sp_set_session_context @key = N'TenantId', @value = @TenantId;

        INSERT INTO dbo.TenantPageMappings (
          Id, TenantId, Platform, PlatformPageId, PageAccessToken, PageAccessTokenEnc, TokenEncVersion, TokenLast4,
          WebhookVerifyToken, IsActive, TokenValidationStatus, TokenValidationMessage, TokenLastValidatedAt,
          TokenRotatedAt, TokenEncryptedAt, ConnectedByUserId, CreatedAt, UpdatedAt
        )
        OUTPUT inserted.*
        VALUES (
          NEWID(), @TenantId, @Platform, @PlatformPageId, @PageAccessToken, @PageAccessTokenEnc, @TokenEncVersion, @TokenLast4,
          @WebhookVerifyToken, 1, @TokenValidationStatus, @TokenValidationMessage,
          CASE WHEN @ValidateFlag = 1 THEN SYSUTCDATETIME() ELSE NULL END,
          CASE WHEN @PageAccessTokenEnc IS NOT NULL OR @PageAccessToken IS NOT NULL THEN SYSUTCDATETIME() ELSE NULL END,
          CASE WHEN @PageAccessTokenEnc IS NOT NULL THEN SYSUTCDATETIME() ELSE NULL END,
          @ConnectedByUserId, SYSUTCDATETIME(), SYSUTCDATETIME()
        );
      `);

      const created = this.mapChannelRow(result.recordset[0]);
      await this.writeAudit({
        tenantId, channelMappingId: created.id, userId: actor?.userId, action: "CHANNEL_CONNECTED",
        platform: data.platform, platformPageId: data.platformPageId,
        details: { validateToken: !!data.validateToken, tokenEncrypted: created.tokenEncrypted, validationStatus: validation.status },
        ipAddress: actor?.ip || null, correlationId: actor?.correlationId || null,
      });
      return { ...created, tokenValidation: { status: validation.status, message: validation.message, valid: validation.valid } };
    } catch (err: any) {
      if (err.number === 2627 || err.number === 2601 || (err.message && err.message.includes("UQ_TenantPageMappings_Platform_Page"))) {
        throw new ConflictError(`This ${data.platform} Page ID / Number is already connected.`, "CHANNEL_ALREADY_MAPPED");
      }
      throw err;
    }
  }

  async updateChannel(tenantId: string, channelId: string, patch: { webhookVerifyToken?: string; isActive?: boolean }, actor?: { userId?: string; ip?: string | null; correlationId?: string | null }) {
    if (patch.webhookVerifyToken == null && typeof patch.isActive !== "boolean") {
      throw new ValidationError("No channel fields provided for update", "CHANNEL_UPDATE_EMPTY");
    }
    const pool = await getDbPool();
    const req = pool.request();
    req.input("TenantId", tenantId);
    req.input("ChannelId", channelId);
    req.input("WebhookVerifyToken", patch.webhookVerifyToken ?? null);
    req.input("IsActive", typeof patch.isActive === "boolean" ? (patch.isActive ? 1 : 0) : null);

    const result = await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantId;
      UPDATE dbo.TenantPageMappings
      SET
        WebhookVerifyToken = COALESCE(@WebhookVerifyToken, WebhookVerifyToken),
        IsActive = COALESCE(@IsActive, IsActive),
        UpdatedAt = SYSUTCDATETIME()
      OUTPUT inserted.*
      WHERE TenantId = @TenantId AND Id = @ChannelId;
    `);
    if (!result.recordset[0]) throw new NotFoundError("Channel mapping not found", "CHANNEL_NOT_FOUND");
    const updated = this.mapChannelRow(result.recordset[0]);
    await this.writeAudit({
      tenantId, channelMappingId: channelId, userId: actor?.userId, action: "CHANNEL_UPDATED",
      platform: updated.platform, platformPageId: updated.platformPageId,
      details: { changed: { webhookVerifyToken: patch.webhookVerifyToken != null, isActive: typeof patch.isActive === "boolean" } },
      ipAddress: actor?.ip || null, correlationId: actor?.correlationId || null,
    });
    return updated;
  }

  async toggleChannel(tenantId: string, channelId: string, isActive: boolean, actor?: { userId?: string; ip?: string | null; correlationId?: string | null }) {
    const updated = await this.updateChannel(tenantId, channelId, { isActive }, actor);
    await this.writeAudit({
      tenantId, channelMappingId: channelId, userId: actor?.userId, action: isActive ? "CHANNEL_ACTIVATED" : "CHANNEL_DEACTIVATED",
      platform: updated.platform, platformPageId: updated.platformPageId,
      details: { isActive }, ipAddress: actor?.ip || null, correlationId: actor?.correlationId || null,
    });
    return updated;
  }

  async rotateToken(tenantId: string, channelId: string, newToken: string, validateToken: boolean, actor?: { userId?: string; ip?: string | null; correlationId?: string | null }) {
    const pool = await getDbPool();
    // Load channel for platform/page id
    const existing = await this.getChannel(tenantId, channelId);
    let validation: any = { status: "UNKNOWN", message: "Token validation skipped", valid: null };
    if (validateToken) {
      validation = await this.validateProviderToken(existing.platform, existing.platformPageId, newToken);
      if (!validation.valid) {
        throw new ValidationError(`Provider token validation failed: ${validation.message}`, "CHANNEL_TOKEN_INVALID");
      }
    }
    const tokenStore = this.resolveTokenForStorage(newToken);
    const req = pool.request();
    req.input("TenantId", tenantId);
    req.input("ChannelId", channelId);
    req.input("PageAccessToken", tokenStore.plainLegacy);
    req.input("PageAccessTokenEnc", tokenStore.encrypted);
    req.input("TokenEncVersion", tokenStore.encrypted ? 1 : 0);
    req.input("TokenLast4", tokenStore.last4);
    req.input("TokenValidationStatus", validation.status || "UNKNOWN");
    req.input("TokenValidationMessage", validation.message || null);
    req.input("ValidateFlag", validateToken ? 1 : 0);

    const result = await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantId;
      UPDATE dbo.TenantPageMappings
      SET
        PageAccessToken = @PageAccessToken,
        PageAccessTokenEnc = @PageAccessTokenEnc,
        TokenEncVersion = @TokenEncVersion,
        TokenLast4 = @TokenLast4,
        TokenRotatedAt = SYSUTCDATETIME(),
        TokenEncryptedAt = CASE WHEN @PageAccessTokenEnc IS NOT NULL THEN SYSUTCDATETIME() ELSE TokenEncryptedAt END,
        TokenValidationStatus = @TokenValidationStatus,
        TokenValidationMessage = @TokenValidationMessage,
        TokenLastValidatedAt = CASE WHEN @ValidateFlag = 1 THEN SYSUTCDATETIME() ELSE TokenLastValidatedAt END,
        UpdatedAt = SYSUTCDATETIME()
      OUTPUT inserted.*
      WHERE TenantId = @TenantId AND Id = @ChannelId;
    `);
    if (!result.recordset[0]) throw new NotFoundError("Channel mapping not found", "CHANNEL_NOT_FOUND");
    const updated = this.mapChannelRow(result.recordset[0]);
    await this.writeAudit({
      tenantId, channelMappingId: channelId, userId: actor?.userId, action: "CHANNEL_TOKEN_ROTATED",
      platform: updated.platform, platformPageId: updated.platformPageId,
      details: { validated: validateToken, tokenEncrypted: updated.tokenEncrypted, validationStatus: validation.status },
      ipAddress: actor?.ip || null, correlationId: actor?.correlationId || null,
    });
    return { ...updated, tokenValidation: { status: validation.status, message: validation.message, valid: validation.valid } };
  }

  async validateChannel(tenantId: string, channelId: string, overrideToken?: string, actor?: { userId?: string; ip?: string | null; correlationId?: string | null }) {
    const pool = await getDbPool();
    const req = pool.request();
    req.input("TenantId", tenantId);
    req.input("ChannelId", channelId);
    const res = await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantId;
      SELECT TOP 1 * FROM dbo.TenantPageMappings WHERE TenantId = @TenantId AND Id = @ChannelId;
    `);
    const row = res.recordset[0];
    if (!row) throw new NotFoundError("Channel mapping not found", "CHANNEL_NOT_FOUND");
    const token = overrideToken || this.decryptStoredToken(row);
    if (!token) throw new ValidationError("No access token available for validation", "CHANNEL_TOKEN_MISSING");

    const validation = await this.validateProviderToken(row.Platform, row.PlatformPageId, token);
    const upd = pool.request();
    upd.input("TenantId", tenantId);
    upd.input("ChannelId", channelId);
    upd.input("Status", validation.status);
    upd.input("Message", validation.message || null);
    await upd.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantId;
      UPDATE dbo.TenantPageMappings
      SET TokenValidationStatus = @Status, TokenValidationMessage = @Message,
          TokenLastValidatedAt = SYSUTCDATETIME(), UpdatedAt = SYSUTCDATETIME()
      WHERE TenantId = @TenantId AND Id = @ChannelId;
    `);

    await this.writeAudit({
      tenantId, channelMappingId: channelId, userId: actor?.userId, action: "CHANNEL_TOKEN_VALIDATED",
      platform: row.Platform, platformPageId: row.PlatformPageId,
      details: { status: validation.status, message: validation.message, usedOverrideToken: !!overrideToken },
      ipAddress: actor?.ip || null, correlationId: actor?.correlationId || null,
    });

    return {
      channelId,
      platform: row.Platform,
      platformPageId: row.PlatformPageId,
      validation,
      validatedAt: new Date().toISOString(),
    };
  }

  async deleteChannel(tenantId: string, channelId: string, actor?: { userId?: string; ip?: string | null; correlationId?: string | null }) {
    const pool = await getDbPool();
    const req = pool.request();
    req.input("TenantId", tenantId);
    req.input("ChannelId", channelId);
    const result = await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantId;
      DELETE FROM dbo.TenantPageMappings
      OUTPUT deleted.Id, deleted.Platform, deleted.PlatformPageId
      WHERE TenantId = @TenantId AND Id = @ChannelId;
    `);
    if (!result.recordset[0]) throw new NotFoundError("Channel mapping not found", "CHANNEL_NOT_FOUND");
    const deleted = result.recordset[0];
    await this.writeAudit({
      tenantId, channelMappingId: deleted.Id, userId: actor?.userId, action: "CHANNEL_DISCONNECTED",
      platform: deleted.Platform, platformPageId: deleted.PlatformPageId,
      details: {}, ipAddress: actor?.ip || null, correlationId: actor?.correlationId || null,
    });
    return { id: deleted.Id, platform: deleted.Platform, platformPageId: deleted.PlatformPageId, disconnected: true };
  }

  async listAudit(tenantId: string, channelId: string, query?: { page?: number; limit?: number }) {
    const page = Math.max(1, Number(query?.page || 1));
    const limit = Math.min(100, Math.max(1, Number(query?.limit || 20)));
    const offset = (page - 1) * limit;
    const pool = await getDbPool();
    const req = pool.request();
    req.input("TenantId", tenantId);
    req.input("ChannelId", channelId);
    req.input("Offset", offset);
    req.input("Limit", limit);
    const result = await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantId;
      IF OBJECT_ID('dbo.ChannelAuditLogs', 'U') IS NULL
      BEGIN
        SELECT CAST(0 AS INT) AS __empty__;
      END
      ELSE
      BEGIN
        SELECT Id, TenantId, ChannelMappingId, UserId, Action, Platform, PlatformPageId, Details, IpAddress, CorrelationId, CreatedAt
        FROM dbo.ChannelAuditLogs
        WHERE TenantId = @TenantId AND ChannelMappingId = @ChannelId
        ORDER BY CreatedAt DESC
        OFFSET @Offset ROWS FETCH NEXT @Limit ROWS ONLY;

        SELECT COUNT(1) AS total
        FROM dbo.ChannelAuditLogs
        WHERE TenantId = @TenantId AND ChannelMappingId = @ChannelId;
      END
    `);
    const sets = (result.recordsets || []) as any[];
    if (sets.length === 1 && sets[0]?.[0]?.__empty__ !== undefined) {
      return { items: [], pagination: { page, limit, total: 0, hasMore: false } };
    }
    const rows = sets[0] || [];
    const total = Number(sets[1]?.[0]?.total ?? 0);
    const items = rows.map((r: any) => ({
      id: r.Id, action: r.Action, platform: r.Platform, platformPageId: r.PlatformPageId,
      userId: r.UserId || null, correlationId: r.CorrelationId || null, ipAddress: r.IpAddress || null,
      details: (() => { try { return r.Details ? JSON.parse(r.Details) : null; } catch { return r.Details; } })(),
      createdAt: nowIso(r.CreatedAt),
    }));
    return { items, pagination: { page, limit, total, hasMore: offset + items.length < total } };
  }

  async getWebhookInfo(reqHost: string, protocol: string) {
    const base = env.APP_PUBLIC_URL || `${protocol}://${reqHost}`;
    return {
      webhookCallbackUrl: `${base}/api/v1/webhooks/meta`,
      // Do not expose global verify token; tenants use per-channel verify tokens.
      verifyTokenStrategy: "PER_CHANNEL",
      globalVerifyTokenConfigured: !!env.META_VERIFY_TOKEN,
      supportedPlatforms: ["FACEBOOK", "WHATSAPP", "INSTAGRAM"],
      tokenEncryptionEnabled: canEncryptTokens(),
      providerValidationAvailable: typeof (globalThis as any).fetch === "function",
      requiredPermissions: {
        facebook: ["pages_messaging", "pages_show_list", "pages_manage_metadata"],
        whatsapp: ["whatsapp_business_messaging", "whatsapp_business_management"],
        instagram: ["instagram_basic", "instagram_manage_messages", "pages_messaging"],
      },
    };
  }

  /**
   * Webhook routing lookup (RLS bypass). Returns decrypted token for downstream worker use.
   */
  async getTenantByPlatformPage(platform: string, platformPageId: string) {
    const pool = await getDbPool();
    const req = pool.request();
    req.input("Platform", platform.toUpperCase());
    req.input("PlatformPageId", platformPageId);

    const result = await req.query(`
      EXEC sp_set_session_context @key = N'BypassRLS', @value = 1;
      SELECT TOP 1
        Id, TenantId, Platform, PlatformPageId, PageAccessToken, PageAccessTokenEnc, TokenLast4,
        WebhookVerifyToken, IsActive
      FROM dbo.TenantPageMappings
      WHERE Platform = @Platform AND PlatformPageId = @PlatformPageId AND IsActive = 1;
      EXEC sp_set_session_context @key = N'BypassRLS', @value = NULL;
    `);

    const row = result.recordset[0];
    if (!row) return null;
    const accessToken = this.decryptStoredToken(row);
    return {
      ...row,
      PageAccessTokenDecrypted: accessToken,
      PageAccessTokenMasked: maskSecret(accessToken),
      HasAccessToken: !!accessToken,
    };
  }
}

export const integrationsService = new IntegrationsService();


