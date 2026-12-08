/**
 * incomplete-orders.service.ts — Abandoned Checkout Recovery Engine (1h & 24h automation)
 */

import sql from "mssql";
import { getDbPool } from "../../database/connection";
import { logger } from "../../core/utils/logger";
import { NotFoundError } from "../../core/errors/app.error";

function round2(n: number): number {
  return Number(Number(n || 0).toFixed(2));
}

export interface IncompleteOrderRecord {
  id: string;
  platform: string;
  customerSenderId: string | null;
  customerName: string;
  customerPhone: string | null;
  customerAddress: string | null;
  district: string | null;
  thana: string | null;
  cartItems: Array<{
    productId?: string;
    title: string;
    variantId?: string;
    sku?: string;
    size?: string;
    quantity: number;
    unitPrice: number;
  }>;
  totalAmount: number;
  dropoffStage: string;
  status: string;
  stage1SentAt: string | null;
  stage2SentAt: string | null;
  recoveredOrderId: string | null;
  recoveredAt: string | null;
  abandonedAt: string;
  createdAt: string;
}

export interface IncompleteOrderSettingsResult {
  isAutoRecoveryEnabled: boolean;
  stage1DelayMinutes: number;
  stage1Template: string;
  stage2DelayHours: number;
  stage2Template: string;
  stage2CouponCode: string | null;
}

const DEFAULT_STAGE1_TEMPLATE =
  "আসসালামু আলাইকুম {{name}}! আপনি {{product}}-এর অর্ডারটি কনফার্ম করেননি। আপনি কি অর্ডারটি পাঠাতে চান? কনফার্ম করতে 'হ্যাঁ' লিখে মেসেজ দিন। ধন্যবাদ!";

const DEFAULT_STAGE2_TEMPLATE =
  "আসসালামু আলাইকুম {{name}}! আপনার ব্যাগে থাকা {{product}}-এর স্টক সীমিত! আজই অর্ডার কনফার্ম করতে স্পেশাল কুপন কোড ব্যবহার করুন: {{coupon}}। কনফার্ম করতে 'অর্ডার করুন' লিখে মেসেজ দিন।";

export class IncompleteOrdersService {
  /**
   * 1. Capture or update an incomplete checkout session
   */
  async captureIncompleteOrder(
    tenantId: string,
    payload: {
      platform: "FACEBOOK" | "WHATSAPP" | "WEB" | "INSTAGRAM";
      customerSenderId?: string;
      customerName?: string;
      customerPhone?: string;
      customerAddress?: string;
      district?: string;
      thana?: string;
      cartItems: any[];
      totalAmount: number;
      dropoffStage: "COLLECTING_INFO" | "AWAITING_CONFIRMATION" | "WEB_CART";
    }
  ): Promise<{ id: string; status: string }> {
    const pool = await getDbPool();
    const req = pool.request();

    const cartJson = JSON.stringify(payload.cartItems || []);

    req.input("TenantId", sql.UniqueIdentifier, tenantId);
    req.input("Platform", sql.NVarChar(50), payload.platform);
    req.input("CustomerSenderId", sql.NVarChar(100), payload.customerSenderId || null);
    req.input("CustomerName", sql.NVarChar(255), payload.customerName || "Customer");
    req.input("CustomerPhone", sql.NVarChar(30), payload.customerPhone || null);
    req.input("CustomerAddress", sql.NVarChar(500), payload.customerAddress || null);
    req.input("District", sql.NVarChar(100), payload.district || null);
    req.input("Thana", sql.NVarChar(100), payload.thana || null);
    req.input("CartItemsJson", sql.NVarChar(sql.MAX), cartJson);
    req.input("TotalAmount", sql.Decimal(18, 2), payload.totalAmount);
    req.input("DropoffStage", sql.NVarChar(50), payload.dropoffStage);

    // If customer has an active unrecovered incomplete order for this session/phone, update it
    const existing = await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantId;

      SELECT TOP 1 Id
      FROM dbo.IncompleteOrders
      WHERE TenantId = @TenantId
        AND Status IN ('ABANDONED', 'STAGE1_SENT')
        AND (
          (@CustomerSenderId IS NOT NULL AND CustomerSenderId = @CustomerSenderId)
          OR (@CustomerPhone IS NOT NULL AND CustomerPhone = @CustomerPhone)
        )
      ORDER BY CreatedAt DESC;
    `);

    let incompleteId: string;

    if (existing.recordset[0]) {
      incompleteId = existing.recordset[0].Id;
      const uReq = pool.request();
      uReq.input("TenantId", sql.UniqueIdentifier, tenantId);
      uReq.input("Id", sql.UniqueIdentifier, incompleteId);
      uReq.input("CustomerName", sql.NVarChar(255), payload.customerName || "Customer");
      uReq.input("CustomerPhone", sql.NVarChar(30), payload.customerPhone || null);
      uReq.input("CustomerAddress", sql.NVarChar(500), payload.customerAddress || null);
      uReq.input("District", sql.NVarChar(100), payload.district || null);
      uReq.input("Thana", sql.NVarChar(100), payload.thana || null);
      uReq.input("CartItemsJson", sql.NVarChar(sql.MAX), cartJson);
      uReq.input("TotalAmount", sql.Decimal(18, 2), payload.totalAmount);
      uReq.input("DropoffStage", sql.NVarChar(50), payload.dropoffStage);

      await uReq.query(`
        EXEC sp_set_session_context @key = N'TenantId', @value = @TenantId;

        UPDATE dbo.IncompleteOrders
        SET
          CustomerName = COALESCE(@CustomerName, CustomerName),
          CustomerPhone = COALESCE(@CustomerPhone, CustomerPhone),
          CustomerAddress = COALESCE(@CustomerAddress, CustomerAddress),
          District = COALESCE(@District, District),
          Thana = COALESCE(@Thana, Thana),
          CartItemsJson = @CartItemsJson,
          TotalAmount = @TotalAmount,
          DropoffStage = @DropoffStage,
          AbandonedAt = SYSUTCDATETIME(),
          UpdatedAt = SYSUTCDATETIME()
        WHERE TenantId = @TenantId AND Id = @Id;
      `);
    } else {
      const iReq = pool.request();
      iReq.input("TenantId", sql.UniqueIdentifier, tenantId);
      iReq.input("Platform", sql.NVarChar(50), payload.platform);
      iReq.input("CustomerSenderId", sql.NVarChar(100), payload.customerSenderId || null);
      iReq.input("CustomerName", sql.NVarChar(255), payload.customerName || "Customer");
      iReq.input("CustomerPhone", sql.NVarChar(30), payload.customerPhone || null);
      iReq.input("CustomerAddress", sql.NVarChar(500), payload.customerAddress || null);
      iReq.input("District", sql.NVarChar(100), payload.district || null);
      iReq.input("Thana", sql.NVarChar(100), payload.thana || null);
      iReq.input("CartItemsJson", sql.NVarChar(sql.MAX), cartJson);
      iReq.input("TotalAmount", sql.Decimal(18, 2), payload.totalAmount);
      iReq.input("DropoffStage", sql.NVarChar(50), payload.dropoffStage);

      const ins = await iReq.query(`
        EXEC sp_set_session_context @key = N'TenantId', @value = @TenantId;

        INSERT INTO dbo.IncompleteOrders (
          TenantId, Platform, CustomerSenderId, CustomerName, CustomerPhone, CustomerAddress, District, Thana, CartItemsJson, TotalAmount, DropoffStage, Status
        )
        OUTPUT INSERTED.Id
        VALUES (
          @TenantId, @Platform, @CustomerSenderId, @CustomerName, @CustomerPhone, @CustomerAddress, @District, @Thana, @CartItemsJson, @TotalAmount, @DropoffStage, 'ABANDONED'
        );
      `);
      incompleteId = ins.recordset[0].Id;
    }

    logger.info("Incomplete order tracked", {
      tenantId,
      incompleteId,
      platform: payload.platform,
      totalAmount: payload.totalAmount,
    });

    return { id: incompleteId, status: "ABANDONED" };
  }

  /**
   * 2. Get Incomplete Orders with KPI summary
   */
  async getIncompleteOrders(
    tenantId: string,
    query: { status?: string; page?: number; limit?: number }
  ) {
    const pool = await getDbPool();
    const req = pool.request();

    const page = Math.max(1, Number(query.page || 1));
    const limit = Math.min(100, Math.max(1, Number(query.limit || 20)));
    const offset = (page - 1) * limit;

    req.input("TenantId", sql.UniqueIdentifier, tenantId);
    req.input("StatusFilter", sql.NVarChar(30), query.status && query.status !== "ALL" ? query.status : null);
    req.input("Offset", sql.Int, offset);
    req.input("Limit", sql.Int, limit);

    const result = await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantId;

      -- 1. KPI summary
      SELECT
        COUNT(*) AS TotalAbandonedCount,
        ISNULL(SUM(TotalAmount), 0) AS TotalPotentialRevenue,
        COUNT(CASE WHEN Status = 'RECOVERED' THEN 1 END) AS RecoveredCount,
        ISNULL(SUM(CASE WHEN Status = 'RECOVERED' THEN TotalAmount ELSE 0 END), 0) AS RecoveredRevenue,
        COUNT(CASE WHEN Status IN ('ABANDONED', 'STAGE1_SENT', 'STAGE2_SENT') THEN 1 END) AS PendingRecoveryCount
      FROM dbo.IncompleteOrders
      WHERE TenantId = @TenantId;

      -- 2. Paginated rows
      SELECT
        Id,
        Platform,
        CustomerSenderId,
        CustomerName,
        CustomerPhone,
        CustomerAddress,
        District,
        Thana,
        CartItemsJson,
        TotalAmount,
        DropoffStage,
        Status,
        Stage1SentAt,
        Stage2SentAt,
        RecoveredOrderId,
        RecoveredAt,
        AbandonedAt,
        CreatedAt
      FROM dbo.IncompleteOrders
      WHERE TenantId = @TenantId
        AND (@StatusFilter IS NULL OR Status = @StatusFilter)
      ORDER BY AbandonedAt DESC
      OFFSET @Offset ROWS FETCH NEXT @Limit ROWS ONLY;
    `);

    const sets = result.recordsets as any[];
    const kpiRow = sets[0]?.[0] || {};
    const rows = sets[1] || [];

    const totalCount = Number(kpiRow.TotalAbandonedCount || 0);
    const recoveredCount = Number(kpiRow.RecoveredCount || 0);
    const conversionRatePercent = totalCount > 0 ? round2((recoveredCount / totalCount) * 100) : 0;

    const items: IncompleteOrderRecord[] = rows.map((r: any) => {
      let cartItems = [];
      try {
        cartItems = JSON.parse(r.CartItemsJson || "[]");
      } catch {
        cartItems = [];
      }
      return {
        id: String(r.Id),
        platform: String(r.Platform),
        customerSenderId: r.CustomerSenderId ? String(r.CustomerSenderId) : null,
        customerName: String(r.CustomerName || "Customer"),
        customerPhone: r.CustomerPhone ? String(r.CustomerPhone) : null,
        customerAddress: r.CustomerAddress ? String(r.CustomerAddress) : null,
        district: r.District ? String(r.District) : null,
        thana: r.Thana ? String(r.Thana) : null,
        cartItems,
        totalAmount: round2(r.TotalAmount),
        dropoffStage: String(r.DropoffStage),
        status: String(r.Status),
        stage1SentAt: r.Stage1SentAt ? new Date(r.Stage1SentAt).toISOString() : null,
        stage2SentAt: r.Stage2SentAt ? new Date(r.Stage2SentAt).toISOString() : null,
        recoveredOrderId: r.RecoveredOrderId ? String(r.RecoveredOrderId) : null,
        recoveredAt: r.RecoveredAt ? new Date(r.RecoveredAt).toISOString() : null,
        abandonedAt: new Date(r.AbandonedAt).toISOString(),
        createdAt: new Date(r.CreatedAt).toISOString(),
      };
    });

    return {
      kpi: {
        totalAbandonedCount: totalCount,
        totalPotentialRevenue: round2(kpiRow.TotalPotentialRevenue || 0),
        recoveredCount,
        recoveredRevenue: round2(kpiRow.RecoveredRevenue || 0),
        pendingRecoveryCount: Number(kpiRow.PendingRecoveryCount || 0),
        conversionRatePercent,
      },
      items,
      pagination: {
        page,
        limit,
        total: totalCount,
        totalPages: totalCount === 0 ? 0 : Math.ceil(totalCount / limit),
      },
    };
  }

  /**
   * 3. Get recovery automation settings
   */
  async getSettings(tenantId: string): Promise<IncompleteOrderSettingsResult> {
    const pool = await getDbPool();
    const req = pool.request();
    req.input("TenantId", sql.UniqueIdentifier, tenantId);

    const res = await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantId;

      SELECT IsAutoRecoveryEnabled, Stage1DelayMinutes, Stage1Template, Stage2DelayHours, Stage2Template, Stage2CouponCode
      FROM dbo.IncompleteOrderSettings
      WHERE TenantId = @TenantId;
    `);

    const row = res.recordset[0];
    if (!row) {
      return {
        isAutoRecoveryEnabled: true,
        stage1DelayMinutes: 60,
        stage1Template: DEFAULT_STAGE1_TEMPLATE,
        stage2DelayHours: 24,
        stage2Template: DEFAULT_STAGE2_TEMPLATE,
        stage2CouponCode: "SAVE50",
      };
    }

    return {
      isAutoRecoveryEnabled: Boolean(row.IsAutoRecoveryEnabled),
      stage1DelayMinutes: Number(row.Stage1DelayMinutes || 60),
      stage1Template: row.Stage1Template || DEFAULT_STAGE1_TEMPLATE,
      stage2DelayHours: Number(row.Stage2DelayHours || 24),
      stage2Template: row.Stage2Template || DEFAULT_STAGE2_TEMPLATE,
      stage2CouponCode: row.Stage2CouponCode || null,
    };
  }

  /**
   * 4. Update recovery automation settings
   */
  async updateSettings(
    tenantId: string,
    payload: {
      isAutoRecoveryEnabled: boolean;
      stage1DelayMinutes: number;
      stage1Template?: string;
      stage2DelayHours: number;
      stage2Template?: string;
      stage2CouponCode?: string;
    }
  ): Promise<IncompleteOrderSettingsResult> {
    const pool = await getDbPool();
    const req = pool.request();

    req.input("TenantId", sql.UniqueIdentifier, tenantId);
    req.input("IsAutoRecoveryEnabled", sql.Bit, payload.isAutoRecoveryEnabled ? 1 : 0);
    req.input("Stage1DelayMinutes", sql.Int, payload.stage1DelayMinutes);
    req.input("Stage1Template", sql.NVarChar(sql.MAX), payload.stage1Template || DEFAULT_STAGE1_TEMPLATE);
    req.input("Stage2DelayHours", sql.Int, payload.stage2DelayHours);
    req.input("Stage2Template", sql.NVarChar(sql.MAX), payload.stage2Template || DEFAULT_STAGE2_TEMPLATE);
    req.input("Stage2CouponCode", sql.NVarChar(50), payload.stage2CouponCode || null);

    await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantId;

      IF EXISTS (SELECT 1 FROM dbo.IncompleteOrderSettings WHERE TenantId = @TenantId)
      BEGIN
        UPDATE dbo.IncompleteOrderSettings
        SET
          IsAutoRecoveryEnabled = @IsAutoRecoveryEnabled,
          Stage1DelayMinutes = @Stage1DelayMinutes,
          Stage1Template = @Stage1Template,
          Stage2DelayHours = @Stage2DelayHours,
          Stage2Template = @Stage2Template,
          Stage2CouponCode = @Stage2CouponCode,
          UpdatedAt = SYSUTCDATETIME()
        WHERE TenantId = @TenantId;
      END
      ELSE
      BEGIN
        INSERT INTO dbo.IncompleteOrderSettings (
          TenantId, IsAutoRecoveryEnabled, Stage1DelayMinutes, Stage1Template, Stage2DelayHours, Stage2Template, Stage2CouponCode
        )
        VALUES (
          @TenantId, @IsAutoRecoveryEnabled, @Stage1DelayMinutes, @Stage1Template, @Stage2DelayHours, @Stage2Template, @Stage2CouponCode
        );
      END
    `);

    logger.info("Incomplete order settings updated", { tenantId, enabled: payload.isAutoRecoveryEnabled });
    return this.getSettings(tenantId);
  }

  /**
   * 5. Dispatch Recovery Message (Stage 1 or Stage 2)
   */
  async dispatchRecoveryMessage(
    tenantId: string,
    incompleteOrderId: string,
    stage: "STAGE1" | "STAGE2",
    customMessage?: string
  ) {
    const pool = await getDbPool();
    const req = pool.request();

    req.input("TenantId", sql.UniqueIdentifier, tenantId);
    req.input("Id", sql.UniqueIdentifier, incompleteOrderId);

    const res = await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantId;

      SELECT Id, Platform, CustomerSenderId, CustomerName, CustomerPhone, CartItemsJson, TotalAmount, Status
      FROM dbo.IncompleteOrders
      WHERE TenantId = @TenantId AND Id = @Id;
    `);

    const order = res.recordset[0];
    if (!order) {
      throw new NotFoundError("Incomplete order not found");
    }

    const settings = await this.getSettings(tenantId);
    let cartItems = [];
    try {
      cartItems = JSON.parse(order.CartItemsJson || "[]");
    } catch {
      cartItems = [];
    }

    const primaryProductTitle = cartItems[0]?.title || "আপনার নির্বাচিত পণ্য";
    const template =
      customMessage ||
      (stage === "STAGE1" ? settings.stage1Template : settings.stage2Template);

    const finalMessage = template
      .replace(/{{name}}/g, order.CustomerName || "গ্রাহক")
      .replace(/{{product}}/g, primaryProductTitle)
      .replace(/{{total}}/g, String(round2(order.TotalAmount)))
      .replace(/{{coupon}}/g, settings.stage2CouponCode || "SPECIAL10");

    const newStatus = stage === "STAGE1" ? "STAGE1_SENT" : "STAGE2_SENT";

    const uReq = pool.request();
    uReq.input("TenantId", sql.UniqueIdentifier, tenantId);
    uReq.input("Id", sql.UniqueIdentifier, incompleteOrderId);
    uReq.input("NewStatus", sql.NVarChar(30), newStatus);

    if (stage === "STAGE1") {
      await uReq.query(`
        EXEC sp_set_session_context @key = N'TenantId', @value = @TenantId;

        UPDATE dbo.IncompleteOrders
        SET
          Status = @NewStatus,
          Stage1SentAt = SYSUTCDATETIME(),
          UpdatedAt = SYSUTCDATETIME()
        WHERE TenantId = @TenantId AND Id = @Id;
      `);
    } else {
      await uReq.query(`
        EXEC sp_set_session_context @key = N'TenantId', @value = @TenantId;

        UPDATE dbo.IncompleteOrders
        SET
          Status = @NewStatus,
          Stage2SentAt = SYSUTCDATETIME(),
          UpdatedAt = SYSUTCDATETIME()
        WHERE TenantId = @TenantId AND Id = @Id;
      `);
    }

    logger.info("Recovery message dispatched", {
      tenantId,
      incompleteOrderId,
      stage,
      platform: order.Platform,
      phone: order.CustomerPhone,
    });

    return {
      success: true,
      stage,
      recipient: order.CustomerPhone || order.CustomerSenderId,
      message: finalMessage,
      dispatchedAt: new Date().toISOString(),
    };
  }

  /**
   * 6. Mark Incomplete Order as Recovered when an order is created
   */
  async markAsRecovered(tenantId: string, incompleteOrderId: string, orderId: string) {
    const pool = await getDbPool();
    const req = pool.request();

    req.input("TenantId", sql.UniqueIdentifier, tenantId);
    req.input("Id", sql.UniqueIdentifier, incompleteOrderId);
    req.input("OrderId", sql.UniqueIdentifier, orderId);

    await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantId;

      UPDATE dbo.IncompleteOrders
      SET
        Status = 'RECOVERED',
        RecoveredOrderId = @OrderId,
        RecoveredAt = SYSUTCDATETIME(),
        UpdatedAt = SYSUTCDATETIME()
      WHERE TenantId = @TenantId AND Id = @Id;
    `);

    logger.info("Incomplete order converted to order", { tenantId, incompleteOrderId, orderId });
  }

  /**
   * 7. Scheduled Automation Processor (Cron / Worker trigger)
   * Evaluates 1-hour and 24-hour drop-offs across tenants
   */
  async processScheduledRecoveries(tenantId?: string) {
    const pool = await getDbPool();
    const req = pool.request();
    req.input("TenantId", sql.UniqueIdentifier, tenantId || null);

    // 1. Stage 1 Candidates: Abandoned >= 60 minutes ago, Status = 'ABANDONED', Stage1SentAt IS NULL
    const stage1Res = await req.query(`
      SELECT o.Id, o.TenantId
      FROM dbo.IncompleteOrders o
      INNER JOIN dbo.IncompleteOrderSettings s ON o.TenantId = s.TenantId
      WHERE (@TenantId IS NULL OR o.TenantId = @TenantId)
        AND s.IsAutoRecoveryEnabled = 1
        AND o.Status = 'ABANDONED'
        AND o.Stage1SentAt IS NULL
        AND DATEDIFF(MINUTE, o.AbandonedAt, SYSUTCDATETIME()) >= s.Stage1DelayMinutes;
    `);

    let stage1Count = 0;
    for (const r of stage1Res.recordset) {
      try {
        await this.dispatchRecoveryMessage(r.TenantId, r.Id, "STAGE1");
        stage1Count++;
      } catch (err) {
        logger.error("Failed to auto-dispatch Stage 1 recovery", { incompleteId: r.Id, err });
      }
    }

    // 2. Stage 2 Candidates: Abandoned >= 24 hours ago, Status = 'STAGE1_SENT', Stage2SentAt IS NULL
    const stage2Req = pool.request();
    stage2Req.input("TenantId", sql.UniqueIdentifier, tenantId || null);

    const stage2Res = await stage2Req.query(`
      SELECT o.Id, o.TenantId
      FROM dbo.IncompleteOrders o
      INNER JOIN dbo.IncompleteOrderSettings s ON o.TenantId = s.TenantId
      WHERE (@TenantId IS NULL OR o.TenantId = @TenantId)
        AND s.IsAutoRecoveryEnabled = 1
        AND o.Status = 'STAGE1_SENT'
        AND o.Stage2SentAt IS NULL
        AND DATEDIFF(HOUR, o.AbandonedAt, SYSUTCDATETIME()) >= s.Stage2DelayHours;
    `);

    let stage2Count = 0;
    for (const r of stage2Res.recordset) {
      try {
        await this.dispatchRecoveryMessage(r.TenantId, r.Id, "STAGE2");
        stage2Count++;
      } catch (err) {
        logger.error("Failed to auto-dispatch Stage 2 recovery", { incompleteId: r.Id, err });
      }
    }

    return {
      success: true,
      stage1Dispatched: stage1Count,
      stage2Dispatched: stage2Count,
      processedAt: new Date().toISOString(),
    };
  }
}

export const incompleteOrdersService = new IncompleteOrdersService();
