/**
 * pos.service.ts — POS Key Management & Offline Synchronizer (Phase 10 hardened)
 *
 * Implements:
 * 1. POS key create/list/revoke (parameterized, tenant-scoped)
 * 2. POS sync with required idempotency key
 * 3. Durable DB-backed idempotency ledger (PosSyncIdempotency) + Redis cache (best-effort)
 * 4. Unique orderNumber replay/conflict handling
 * 5. Atomic stock deduction WITH (UPDLOCK, ROWLOCK)
 * 6. POS metadata persistence (tax/discount/tender/terminal/receipt/clientVersion/idempotency)
 * 7. Audit logging and cache invalidation
 */

import crypto from "crypto";
import sql from "mssql";
import { getDbPool, withTenantContext } from "../../database/connection";
import { getRedisClient } from "../../core/config/redis";
import { NotFoundError, ConcurrencyStockError, ValidationError, ConflictError } from "../../core/errors/app.error";
import { logger } from "../../core/utils/logger";

export interface PosSyncSaleParams {
  tenantId: string;
  terminalId: string;
  counterReceiptNumber: string;
  subtotal: number;
  tax: number;
  discount: number;
  total: number;
  tenderType: "CASH" | "CARD" | "MFS";
  items: { variantId: string; quantity: number; unitPrice: number }[];
  idempotencyKey?: string;
  clientVersion?: string;
  posKeyActor?: string;
  correlationId?: string;
}

type PosSyncResult = {
  orderId: string;
  orderNumber: string;
  status: string;
  channel: string;
  tenderType: "CASH" | "CARD" | "MFS";
  subtotal: number;
  tax: number;
  discount: number;
  total: number;
  terminalId: string;
  counterReceiptNumber: string;
  clientVersion?: string;
  itemsCount: number;
  syncedAt: string;
  replayed?: boolean;
};

function stableStringify(value: any): string {
  if (value === null || value === undefined) return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(",")}]`;
  if (typeof value === "object") {
    const keys = Object.keys(value).sort();
    return `{${keys.map((k) => `${JSON.stringify(k)}:${stableStringify(value[k])}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

function hashPayload(payload: unknown): string {
  return crypto.createHash("sha256").update(stableStringify(payload)).digest("hex");
}

function toPosSyncResult(row: any, replayed = false): PosSyncResult {
  return {
    orderId: row.Id,
    orderNumber: row.OrderNumber,
    status: row.Status,
    channel: row.Channel,
    tenderType: (row.TenderType || "CASH") as "CASH" | "CARD" | "MFS",
    subtotal: Number(row.Subtotal ?? 0),
    tax: Number(row.TaxAmount ?? 0),
    discount: Number(row.DiscountAmount ?? 0),
    total: Number(row.AdvancePaid ?? 0),
    terminalId: row.PosTerminalId || row.TerminalId || "",
    counterReceiptNumber: row.PosReceiptNumber || row.CounterReceiptNumber || "",
    clientVersion: row.PosClientVersion || undefined,
    itemsCount: Number(row.ItemsCount ?? 0),
    syncedAt: row.SyncedAt ? new Date(row.SyncedAt).toISOString() : new Date(row.CreatedAt || Date.now()).toISOString(),
    ...(replayed ? { replayed: true } : {}),
  };
}

export class PosService {
  private hasIdempotencyLedgerTable(): boolean {
    // We try DB operations optimistically and fallback when migration 003 is not applied yet.
    return true;
  }

  /**
   * Generates a new POS key, hashes with SHA-256 and returns full plaintext key once only
   */
  async generateKey(tenantId: string, label: string) {
    const rawSecret = crypto.randomBytes(16).toString("hex");
    const fullKey = `pos_live_${rawSecret}`;
    const keyHash = crypto.createHash("sha256").update(fullKey).digest("hex");

    const pool = await getDbPool();
    const req = pool.request();
    req.input("TenantId", sql.UniqueIdentifier, tenantId);
    req.input("KeyHash", sql.NVarChar(255), keyHash);
    req.input("Label", sql.NVarChar(100), label);

    const res = await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantId;

      INSERT INTO dbo.PosApiKeys (TenantId, KeyHash, Label, IsActive)
      OUTPUT inserted.Id, inserted.CreatedAt
      VALUES (@TenantId, @KeyHash, @Label, 1);
    `);

    const created = res.recordset[0];
    logger.info("Generated POS key", { tenantId, keyId: created.Id, label });

    // Best-effort audit (AuditLogs is outside RLS policy; tenant still recorded)
    try {
      const auditReq = pool.request();
      auditReq.input("TenantId", sql.UniqueIdentifier, tenantId);
      auditReq.input("EntityId", sql.UniqueIdentifier, created.Id);
      auditReq.input("NewValue", sql.NVarChar(sql.MAX), JSON.stringify({ label, maskedKeySuffix: keyHash.slice(-8) }));
      await auditReq.query(`
        INSERT INTO dbo.AuditLogs (TenantId, Action, EntityType, EntityId, NewValue)
        VALUES (@TenantId, 'POS_KEY_CREATED', 'PosApiKeys', @EntityId, @NewValue);
      `);
    } catch (e: any) {
      logger.warn("Failed to write POS key creation audit log", { error: e?.message, tenantId });
    }

    return {
      id: created.Id,
      label,
      apiKey: fullKey, // Return plaintext ONCE only
      createdAt: created.CreatedAt,
      warning: "Store this key safely. It will not be shown again in plaintext.",
    };
  }

  /**
   * Lists POS keys for merchant with masked display
   */
  async listKeys(tenantId: string) {
    const pool = await getDbPool();
    const req = pool.request();
    req.input("TenantId", sql.UniqueIdentifier, tenantId);

    const result = await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantId;

      SELECT Id, Label, KeyHash, IsActive, CreatedAt, LastUsedAt
      FROM dbo.PosApiKeys
      WHERE TenantId = @TenantId
      ORDER BY CreatedAt DESC;
    `);

    const rows = ((result.recordsets as any)?.[0] || result.recordset || []) as any[];
    return rows.map((k: any) => ({
      id: k.Id,
      label: k.Label,
      maskedKey: `pos_live_...${String(k.KeyHash || "").slice(-8)}`,
      isActive: Boolean(k.IsActive),
      createdAt: k.CreatedAt,
      lastUsedAt: k.LastUsedAt || null,
    }));
  }

  /**
   * Revokes a POS Key
   */
  async revokeKey(tenantId: string, keyId: string) {
    const pool = await getDbPool();
    const req = pool.request();
    req.input("TenantId", sql.UniqueIdentifier, tenantId);
    req.input("KeyId", sql.UniqueIdentifier, keyId);

    const res = await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantId;

      UPDATE dbo.PosApiKeys
      SET IsActive = 0
      OUTPUT inserted.Id, inserted.Label
      WHERE Id = @KeyId AND TenantId = @TenantId;
    `);

    const rows = ((res.recordsets as any)?.[0] || res.recordset || []) as any[];
    if (rows.length === 0) {
      throw new NotFoundError("POS Key not found", "KEY_NOT_FOUND");
    }

    logger.info("Revoked POS key", { tenantId, keyId });

    try {
      const auditReq = pool.request();
      auditReq.input("TenantId", sql.UniqueIdentifier, tenantId);
      auditReq.input("EntityId", sql.UniqueIdentifier, keyId);
      auditReq.input("NewValue", sql.NVarChar(sql.MAX), JSON.stringify({ isActive: false, label: rows[0].Label }));
      await auditReq.query(`
        INSERT INTO dbo.AuditLogs (TenantId, Action, EntityType, EntityId, NewValue)
        VALUES (@TenantId, 'POS_KEY_REVOKED', 'PosApiKeys', @EntityId, @NewValue);
      `);
    } catch (e: any) {
      logger.warn("Failed to write POS key revoke audit log", { error: e?.message, tenantId, keyId });
    }

    return { id: keyId, isActive: false, status: "REVOKED" };
  }

  private async tryGetRedisCached(tenantId: string, idempotencyKey: string): Promise<PosSyncResult | null> {
    try {
      const redis = getRedisClient();
      const key = `pos:idempotency:${tenantId}:${idempotencyKey}`;
      const cached = await redis.get(key);
      if (!cached) return null;
      const parsed = JSON.parse(cached);
      logger.info("POS sync idempotency cache hit", { tenantId, idempotencyKey });
      return { ...parsed, replayed: true };
    } catch (e: any) {
      logger.warn("POS sync Redis idempotency read failed; falling back to DB", { error: e?.message, tenantId });
      return null;
    }
  }

  private async trySetRedisCached(tenantId: string, idempotencyKey: string, value: PosSyncResult): Promise<void> {
    try {
      const redis = getRedisClient();
      const key = `pos:idempotency:${tenantId}:${idempotencyKey}`;
      await redis.set(key, JSON.stringify(value), "EX", 600);
    } catch (e: any) {
      logger.warn("POS sync Redis idempotency write failed (non-fatal)", { error: e?.message, tenantId });
    }
  }

  /**
   * Synchronizes retail counter sale with durable idempotency, validation, and atomic inventory reservation
   */
  async syncSale(params: PosSyncSaleParams): Promise<PosSyncResult> {
    const {
      tenantId,
      terminalId,
      counterReceiptNumber,
      subtotal,
      tax,
      discount,
      total,
      tenderType,
      items,
      idempotencyKey,
      clientVersion,
      posKeyActor,
      correlationId,
    } = params;

    if (!idempotencyKey || !idempotencyKey.trim()) {
      throw new ValidationError("x-idempotency-key header is required for POS sync", "MISSING_IDEMPOTENCY_KEY");
    }

    const normalizedKey = idempotencyKey.trim();
    const orderNumber = `POS-${terminalId}-${counterReceiptNumber}`;
    const payloadHash = hashPayload({
      tenantId, terminalId, counterReceiptNumber, subtotal, tax, discount, total, tenderType, items,
      clientVersion: clientVersion || null,
    });

    // 1) Fast path: Redis cache (best-effort)
    const cached = await this.tryGetRedisCached(tenantId, normalizedKey);
    if (cached) return cached;

    // 2) Transactional DB-backed idempotency + order creation
    const result = await withTenantContext(tenantId, async (_tx, req) => {
      // 2a. Durable idempotency lookup (if ledger table exists)
      let ledgerSupported = true;
      try {
        req.input("IdempotencyKey", sql.NVarChar(255), normalizedKey);
        req.input("TenantIdLedger", sql.UniqueIdentifier, tenantId);
        const idemRes = await req.query(`
          SELECT TOP (1) Id, RequestHash, ResponseJson, OrderId, OrderNumber, ExpiresAt
          FROM dbo.PosSyncIdempotency WITH (UPDLOCK, HOLDLOCK)
          WHERE TenantId = @TenantIdLedger AND IdempotencyKey = @IdempotencyKey;
        `);
        const existing = idemRes.recordset?.[0];
        if (existing) {
          if (existing.ExpiresAt && new Date(existing.ExpiresAt).getTime() < Date.now()) {
            // expired row; allow overwrite path below by deleting in same tx
            req.input("ExpiredLedgerId", sql.UniqueIdentifier, existing.Id);
            await req.query(`DELETE FROM dbo.PosSyncIdempotency WHERE Id = @ExpiredLedgerId;`);
          } else {
            if (String(existing.RequestHash) !== payloadHash) {
              throw new ConflictError(
                "Idempotency key reuse with different payload is not allowed",
                "IDEMPOTENCY_KEY_CONFLICT"
              );
            }
            try {
              const parsed = JSON.parse(existing.ResponseJson);
              return { ...(parsed as PosSyncResult), replayed: true } as PosSyncResult;
            } catch {
              // fall through and try to rebuild from order if possible
            }
          }
        }
      } catch (e: any) {
        // Missing table/column (migration 003 not applied) -> fallback mode
        const msg = String(e?.message || "");
        if (msg.includes("Invalid object name") || msg.includes("PosSyncIdempotency")) {
          ledgerSupported = false;
          logger.warn("PosSyncIdempotency table not available; falling back to orderNumber replay", { tenantId });
        } else {
          throw e;
        }
      }

      // 2b. Replay by existing POS orderNumber (durable fallback / race recovery)
      req.input("TenantIdOrder", sql.UniqueIdentifier, tenantId);
      req.input("OrderNumberLookup", sql.NVarChar(50), orderNumber);
      const existingOrderRes = await req.query(`
        SELECT TOP (1)
          o.Id, o.OrderNumber, o.Status, o.Channel, o.Subtotal, o.TaxAmount, o.DiscountAmount,
          o.AdvancePaid, o.TenderType, o.PosTerminalId, o.PosReceiptNumber, o.PosClientVersion, o.CreatedAt,
          (SELECT COUNT(*) FROM dbo.OrderItems oi WHERE oi.OrderId = o.Id AND oi.TenantId = o.TenantId) AS ItemsCount
        FROM dbo.Orders o
        WHERE o.TenantId = @TenantIdOrder AND o.OrderNumber = @OrderNumberLookup;
      `);
      const existingOrder = existingOrderRes.recordset?.[0];
      if (existingOrder) {
        const replay = toPosSyncResult({
          ...existingOrder,
          TerminalId: existingOrder.PosTerminalId,
          CounterReceiptNumber: existingOrder.PosReceiptNumber,
          SyncedAt: existingOrder.CreatedAt,
        }, true);
        if (ledgerSupported) {
          try {
            req.input("ReplayKey", sql.NVarChar(255), normalizedKey);
            req.input("ReplayHash", sql.NVarChar(64), payloadHash);
            req.input("ReplayOrderId", sql.UniqueIdentifier, replay.orderId);
            req.input("ReplayOrderNumber", sql.NVarChar(50), replay.orderNumber);
            req.input("ReplayResponse", sql.NVarChar(sql.MAX), JSON.stringify(replay));
            req.input("ReplayTerminal", sql.NVarChar(100), terminalId);
            req.input("ReplayReceipt", sql.NVarChar(100), counterReceiptNumber);
            await req.query(`
              MERGE dbo.PosSyncIdempotency AS tgt
              USING (SELECT @TenantIdLedger AS TenantId, @ReplayKey AS IdempotencyKey) AS src
              ON tgt.TenantId = src.TenantId AND tgt.IdempotencyKey = src.IdempotencyKey
              WHEN MATCHED THEN
                UPDATE SET ResponseJson = @ReplayResponse, RequestHash = @ReplayHash, OrderId = @ReplayOrderId, OrderNumber = @ReplayOrderNumber, ExpiresAt = DATEADD(MINUTE, 10, SYSUTCDATETIME())
              WHEN NOT MATCHED THEN
                INSERT (TenantId, IdempotencyKey, OrderId, OrderNumber, RequestHash, ResponseJson, TerminalId, CounterReceiptNumber, ExpiresAt)
                VALUES (@TenantIdLedger, @ReplayKey, @ReplayOrderId, @ReplayOrderNumber, @ReplayHash, @ReplayResponse, @ReplayTerminal, @ReplayReceipt, DATEADD(MINUTE, 10, SYSUTCDATETIME()));
            `);
          } catch (e: any) {
            logger.warn("Failed to persist replay record in PosSyncIdempotency (non-fatal)", { error: e?.message, tenantId, orderNumber });
          }
        }
        return replay;
      }

      // 2c. Create new POS sale atomically (lock variants, deduct, insert order/items/audit/ledger)
      const sortedItems = [...items].sort((a, b) => a.variantId.localeCompare(b.variantId));
      const verifiedItems: Array<{ variantId: string; productId: string; sku: string; quantity: number; unitPrice: number; subtotal: number }> = [];

      for (let i = 0; i < sortedItems.length; i++) {
        const item = sortedItems[i];
        req.input(`VarId_${i}`, sql.UniqueIdentifier, item.variantId);
        req.input(`Qty_${i}`, sql.Int, item.quantity);

        const varRes = await req.query(`
          SELECT Id, ProductId, Sku, StockQuantity
          FROM dbo.ProductVariants WITH (UPDLOCK, ROWLOCK)
          WHERE Id = @VarId_${i} AND TenantId = @TenantIdOrder;
        `);

        if (varRes.recordset.length === 0) {
          throw new NotFoundError(`Variant ${item.variantId} not found in catalog`, "VARIANT_NOT_FOUND");
        }

        const variant = varRes.recordset[0];
        if (variant.StockQuantity < item.quantity) {
          throw new ConcurrencyStockError(
            `POS checkout rejected: SKU '${variant.Sku}' stock depleted. Available: ${variant.StockQuantity}, Requested: ${item.quantity}`
          );
        }

        await req.query(`
          UPDATE dbo.ProductVariants
          SET StockQuantity = StockQuantity - @Qty_${i}, UpdatedAt = SYSUTCDATETIME()
          WHERE Id = @VarId_${i} AND TenantId = @TenantIdOrder;
        `);

        verifiedItems.push({
          variantId: variant.Id,
          productId: variant.ProductId,
          sku: variant.Sku,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          subtotal: Number((item.quantity * item.unitPrice).toFixed(2)),
        });
      }

      req.input("OrderNumber", sql.NVarChar(50), orderNumber);
      req.input("Subtotal", sql.Decimal(18, 2), subtotal);
      req.input("Tax", sql.Decimal(18, 2), tax);
      req.input("Discount", sql.Decimal(18, 2), discount);
      req.input("Total", sql.Decimal(18, 2), total);
      req.input("TenderType", sql.NVarChar(20), tenderType);
      req.input("TerminalId", sql.NVarChar(100), terminalId);
      req.input("ReceiptNumber", sql.NVarChar(100), counterReceiptNumber);
      req.input("ClientVersion", sql.NVarChar(50), clientVersion || null);
      req.input("IdempotencyKeyPersist", sql.NVarChar(255), normalizedKey);

      const orderRes = await req.query(`
        INSERT INTO dbo.Orders (
          TenantId, OrderNumber, CustomerName, CustomerPhone, CustomerAddress,
          District, Thana, Subtotal, TaxAmount, DiscountAmount, DeliveryFee, AdvancePaid, CodAmount,
          Status, RiskScore, VerificationType, Channel, TenderType, PosTerminalId, PosReceiptNumber, PosClientVersion, PosIdempotencyKey
        )
        OUTPUT inserted.Id, inserted.CreatedAt
        VALUES (
          @TenantIdOrder, @OrderNumber, N'Walk-in Retail Customer', N'+8801700000000', N'In-Store POS Counter',
          N'Dhaka', N'Retail Store', @Subtotal, @Tax, @Discount, 0.00, @Total, 0.00,
          N'DELIVERED', 0, N'NONE', N'POS_OFFLINE', @TenderType, @TerminalId, @ReceiptNumber, @ClientVersion, @IdempotencyKeyPersist
        );
      `);

      const orderId = orderRes.recordset[0].Id as string;
      const createdAt = orderRes.recordset[0].CreatedAt;

      for (let i = 0; i < verifiedItems.length; i++) {
        const vi = verifiedItems[i];
        req.input(`ItemVariant_${i}`, sql.UniqueIdentifier, vi.variantId);
        req.input(`ItemQty_${i}`, sql.Int, vi.quantity);
        req.input(`ItemUnit_${i}`, sql.Decimal(18, 2), vi.unitPrice);
        req.input(`ItemSub_${i}`, sql.Decimal(18, 2), vi.subtotal);
        req.input(`ItemOrderId_${i}`, sql.UniqueIdentifier, orderId);
        await req.query(`
          INSERT INTO dbo.OrderItems (TenantId, OrderId, VariantId, Quantity, UnitPrice, Subtotal)
          VALUES (@TenantIdOrder, @ItemOrderId_${i}, @ItemVariant_${i}, @ItemQty_${i}, @ItemUnit_${i}, @ItemSub_${i});
        `);
      }

      const syncResult: PosSyncResult = {
        orderId,
        orderNumber,
        status: "DELIVERED",
        channel: "POS_OFFLINE",
        tenderType,
        subtotal,
        tax,
        discount,
        total,
        terminalId,
        counterReceiptNumber,
        clientVersion,
        itemsCount: verifiedItems.length,
        syncedAt: new Date(createdAt || Date.now()).toISOString(),
      };

      // Audit log (best-effort fields; UserId resolved later not required for POS synthetic actor)
      try {
        req.input("AuditEntityId", sql.UniqueIdentifier, orderId);
        req.input("AuditCorrelationId", sql.NVarChar(100), correlationId || null);
        req.input("AuditNewValue", sql.NVarChar(sql.MAX), JSON.stringify({
          orderNumber, subtotal, tax, discount, total, tenderType, terminalId, counterReceiptNumber,
          clientVersion: clientVersion || null, idempotencyKey: normalizedKey, actor: posKeyActor || null,
          itemCount: verifiedItems.length,
        }));
        await req.query(`
          INSERT INTO dbo.AuditLogs (TenantId, Action, EntityType, EntityId, NewValue, CorrelationId)
          VALUES (@TenantIdOrder, 'POS_SALE_SYNCED', 'Orders', @AuditEntityId, @AuditNewValue, @AuditCorrelationId);
        `);
      } catch (e: any) {
        logger.warn("Failed to write POS sale audit log (non-fatal)", { error: e?.message, tenantId, orderId });
      }

      // Persist durable idempotency record (if table exists)
      if (ledgerSupported) {
        req.input("LedgerKey", sql.NVarChar(255), normalizedKey);
        req.input("LedgerHash", sql.NVarChar(64), payloadHash);
        req.input("LedgerOrderId", sql.UniqueIdentifier, orderId);
        req.input("LedgerOrderNumber", sql.NVarChar(50), orderNumber);
        req.input("LedgerResponse", sql.NVarChar(sql.MAX), JSON.stringify(syncResult));
        req.input("LedgerTerminal", sql.NVarChar(100), terminalId);
        req.input("LedgerReceipt", sql.NVarChar(100), counterReceiptNumber);
        await req.query(`
          INSERT INTO dbo.PosSyncIdempotency (
            TenantId, IdempotencyKey, OrderId, OrderNumber, RequestHash, ResponseJson, TerminalId, CounterReceiptNumber, ExpiresAt
          )
          VALUES (
            @TenantIdOrder, @LedgerKey, @LedgerOrderId, @LedgerOrderNumber, @LedgerHash, @LedgerResponse, @LedgerTerminal, @LedgerReceipt, DATEADD(MINUTE, 10, SYSUTCDATETIME())
          );
        `);
      }

      // Invalidate Redis product cache (best-effort)
      try {
        const redis = getRedisClient();
        for (const vi of verifiedItems) {
          await redis.del(`cache:catalog:${tenantId}:${vi.productId}`);
        }
      } catch (e: any) {
        logger.warn("POS sync cache invalidation failed (non-fatal)", { error: e?.message, tenantId, orderId });
      }

      logger.info("POS sale synced", {
        tenantId, orderNumber, orderId, total, tenderType, terminalId, itemsCount: verifiedItems.length,
        actor: posKeyActor, idempotencyKey: normalizedKey,
      });

      return syncResult;
    });

    // 3) Best-effort Redis cache for fast replay
    await this.trySetRedisCached(tenantId, normalizedKey, result);
    return result;
  }
}

export const posService = new PosService();

