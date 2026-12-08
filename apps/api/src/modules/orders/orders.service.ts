/**
 * orders.service.ts — Transactional Order Engine & State Transitions
 *
 * Implements:
 * 1. Pessimistic multi-item stock reservation WITH (UPDLOCK, ROWLOCK)
 * 2. Delivery fee calculation from BdPostalRegistry
 * 3. Fraud risk assessment & verification flag
 * 4. ACID Order & OrderItems creation with AuditLogs trace
 * 5. State Machine validation on status update
 * 6. CSR Manual verification call logging
 */

import { withTenantContext, getDbPool } from "../../database/connection";
import { normalizeBdPhoneNumber } from "../webhooks/normalizers/phone.normalizer";
import { addressNormalizer } from "../webhooks/normalizers/address.normalizer";
import { riskScoreService } from "../risk/risk-score.service";
import { validateStateTransition, OrderStatus } from "./order-state-machine";
import {
  NotFoundError,
  ConcurrencyStockError,
  ConflictError,
  ValidationError,
} from "../../core/errors/app.error";
import { getRedisClient } from "../../core/config/redis";
import { logger } from "../../core/utils/logger";
import { trackingService } from "../tracking/tracking.service";
import { couponService } from "../coupons/coupons.service";
import { conditionalCodService } from "../risk/conditional-cod.service";

export interface CreateOrderParams {
  tenantId: string;
  userId?: string;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  district: string;
  thana: string;
  items: { variantId: string; quantity: number }[];
  advancePaid: number;
  couponCode?: string | null;
  channel: "WEB" | "FACEBOOK_CHAT" | "WHATSAPP" | "POS_OFFLINE" | "MANUAL";
  correlationId?: string;
}

export class OrdersService {
  /**
   * Atomic ACID Order Placement with Pessimistic Locking
   */
  async createOrder(params: CreateOrderParams) {
    const {
      tenantId,
      userId,
      customerName,
      customerPhone,
      customerAddress,
      district,
      thana,
      items,
      advancePaid,
      couponCode,
      channel,
      correlationId,
    } = params;

    // 1. Normalize phone
    const normalizedPhone = normalizeBdPhoneNumber(customerPhone);

    // 2. Evaluate Customer Fraud Risk
    const risk = await riskScoreService.evaluateCustomerRisk(tenantId, normalizedPhone);
    if (risk.isBlacklisted || risk.recommendedAction === "BLOCK_ORDER") {
      throw new ConflictError(
        `Order rejected: Customer ${normalizedPhone} is marked as fraudulent (${risk.blacklistReason})`,
        "CUSTOMER_BLACKLISTED"
      );
    }

    // 3. Determine Delivery Fee via BdPostalRegistry Zone
    const geo = await addressNormalizer.normalizeAddress(`${thana}, ${district}`);
    const deliveryFee = geo.deliveryZone === "INSIDE_DHAKA" ? 70.0 : 130.0;

    // Verification requirement
    let verificationType: "NONE" | "IVR_OTP" | "WHATSAPP_OTP" | "MANUAL_CSR" = "NONE";
    let initialStatus: "PENDING" | "CONFIRMED" = "PENDING";

    if (risk.riskTier === "HIGH_RISK") {
      verificationType = "MANUAL_CSR";
    } else if (risk.riskTier === "MEDIUM_RISK") {
      verificationType = "WHATSAPP_OTP";
    } else {
      initialStatus = "CONFIRMED";
    }

    // 4. Execute inside Transaction with Tenant Context and UPDLOCK
    return await withTenantContext(tenantId, async (tx, req) => {
      let subtotal = 0;
      const verifiedItems: {
        variantId: string;
        sku: string;
        quantity: number;
        unitPrice: number;
        lineTotal: number;
        productId: string;
      }[] = [];

      // Sort variantIds deterministically to prevent cross-transaction deadlocks
      const sortedItems = [...items].sort((a, b) => a.variantId.localeCompare(b.variantId));

      // Acquire UPDLOCK on each variant and verify stock
      for (let i = 0; i < sortedItems.length; i++) {
        const item = sortedItems[i];
        const paramVar = `VarId_${i}`;
        const paramTen = `TenId_${i}`;

        req.input(paramVar, item.variantId);
        req.input(paramTen, tenantId);

        const varRes = await req.query(`
          SELECT Id, ProductId, Sku, Title, Price, StockQuantity
          FROM dbo.ProductVariants WITH (UPDLOCK, ROWLOCK)
          WHERE Id = @${paramVar} AND TenantId = @${paramTen};
        `);

        if (varRes.recordset.length === 0) {
          throw new NotFoundError(`Product variant ${item.variantId} not found`, "VARIANT_NOT_FOUND");
        }

        const variant = varRes.recordset[0];
        const currentStock: number = variant.StockQuantity;

        if (currentStock < item.quantity) {
          logger.warn(
            `Insufficient stock for checkout. SKU: ${variant.Sku}, requested: ${item.quantity}, available: ${currentStock}`
          );
          throw new ConcurrencyStockError(
            `Insufficient inventory stock for SKU '${variant.Sku}'. Available: ${currentStock}, Requested: ${item.quantity}`
          );
        }

        const unitPrice = parseFloat(variant.Price);
        const lineTotal = unitPrice * item.quantity;
        subtotal += lineTotal;

        verifiedItems.push({
          variantId: variant.Id,
          sku: variant.Sku,
          quantity: item.quantity,
          unitPrice,
          lineTotal,
          productId: variant.ProductId,
        });

        // Deduct Stock
        const newStock = currentStock - item.quantity;
        await req.query(`
          UPDATE dbo.ProductVariants
          SET StockQuantity = ${newStock}, UpdatedAt = SYSUTCDATETIME()
          WHERE Id = '${variant.Id}' AND TenantId = '${tenantId}';
        `);
      }

      // Coupon Validation & Discount
      let discountAmount = 0;
      let appliedCouponId: string | null = null;
      let appliedCouponCode: string | null = null;

      if (couponCode) {
        const couponVal = await couponService.validateCoupon(tenantId, {
          code: couponCode,
          orderAmount: subtotal,
          deliveryFee,
          customerPhone: normalizedPhone,
        });

        if (couponVal.valid && couponVal.couponId) {
          discountAmount = couponVal.discountAmount || 0;
          appliedCouponId = couponVal.couponId;
          appliedCouponCode = couponVal.code;
        } else {
          logger.warn(`Coupon ${couponCode} invalid during order creation: ${couponVal.message}`);
        }
      }

      // Calculate Net COD
      const codAmount = Math.max(0, subtotal + deliveryFee - advancePaid - discountAmount);
      const orderNumber = `ORD-${Date.now().toString(36).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`;

      // Conditional COD & Advance Courier Charge Evaluation
      const codEval = await conditionalCodService.evaluateOrderCodStatus(tenantId, {
        subtotal,
        deliveryZone: geo.deliveryZone || (deliveryFee === 70.0 ? "INSIDE_DHAKA" : "OUTSIDE_DHAKA"),
        risk,
        advancePaid,
      });

      let orderStatus = initialStatus;
      let orderVerification = verificationType;
      if (codEval.isCodLocked) {
        orderStatus = "PENDING";
        orderVerification = "MANUAL_CSR";
      }

      // Insert Order Master
      req.input("TenantId", tenantId);
      req.input("OrderNumber", orderNumber);
      req.input("CustomerName", customerName);
      req.input("CustomerPhone", normalizedPhone);
      req.input("CustomerAddress", customerAddress);
      req.input("District", district);
      req.input("Thana", thana);
      req.input("Subtotal", subtotal);
      req.input("DeliveryFee", deliveryFee);
      req.input("AdvancePaid", advancePaid);
      req.input("CodAmount", codAmount);
      req.input("DiscountAmount", discountAmount);
      req.input("CouponCode", appliedCouponCode);
      req.input("Status", orderStatus);
      req.input("RiskScore", risk.riskScore);
      req.input("VerificationType", orderVerification);
      req.input("Channel", channel);
      req.input("IsCodLocked", codEval.isCodLocked ? 1 : 0);
      req.input("CodLockReason", codEval.lockReason);
      req.input("AdvanceCourierChargeRequired", codEval.advanceRequired);
      req.input("AdvancePaymentStatus", codEval.paymentStatus);

      const orderInsertRes = await req.query(`
        INSERT INTO dbo.Orders (
          TenantId, OrderNumber, CustomerName, CustomerPhone, CustomerAddress,
          District, Thana, Subtotal, DeliveryFee, AdvancePaid, CodAmount,
          DiscountAmount, CouponCode,
          Status, RiskScore, VerificationType, Channel,
          IsCodLocked, CodLockReason, AdvanceCourierChargeRequired, AdvancePaymentStatus
        )
        OUTPUT inserted.*
        VALUES (
          @TenantId, @OrderNumber, @CustomerName, @CustomerPhone, @CustomerAddress,
          @District, @Thana, @Subtotal, @DeliveryFee, @AdvancePaid, @CodAmount,
          @DiscountAmount, @CouponCode,
          @Status, @RiskScore, @VerificationType, @Channel,
          @IsCodLocked, @CodLockReason, @AdvanceCourierChargeRequired, @AdvancePaymentStatus
        );
      `);

      const orderId: string = orderInsertRes.recordset[0].Id;
      const createdAt: Date = orderInsertRes.recordset[0].CreatedAt;

      // Record coupon usage if applied
      if (appliedCouponId) {
        await couponService.recordUsage(
          tenantId,
          appliedCouponId,
          orderId,
          normalizedPhone,
          discountAmount
        );
      }

      // Insert Order Items
      for (const item of verifiedItems) {
        await req.query(`
          INSERT INTO dbo.OrderItems (TenantId, OrderId, VariantId, Quantity, UnitPrice, Subtotal)
          VALUES ('${tenantId}', '${orderId}', '${item.variantId}', ${item.quantity}, ${item.unitPrice}, ${item.lineTotal});
        `);
      }

      // Record in AuditLogs
      await req.query(`
        INSERT INTO dbo.AuditLogs (TenantId, UserId, Action, EntityType, EntityId, NewValue, CorrelationId)
        VALUES (
          '${tenantId}',
          ${userId ? `'${userId}'` : "NULL"},
          'ORDER_CREATED',
          'Orders',
          '${orderId}',
          '${JSON.stringify({ orderNumber, subtotal, codAmount, status: initialStatus })}',
          ${correlationId ? `'${correlationId}'` : "NULL"}
        );
      `);

      // Invalidate Redis product cache for modified variants
      const redis = getRedisClient();
      for (const item of verifiedItems) {
        await redis.del(`cache:catalog:${tenantId}:${item.productId}`);
      }

      logger.info(`Order ${orderNumber} created successfully. Subtotal: ${subtotal}, COD: ${codAmount}`);

      // Server-Side Event Tracking (GA4 & Meta CAPI with deduplication eventId)
      const trackingEvtId = `ord_${orderId}`;
      trackingService
        .dispatchServerEvent(tenantId, {
          eventName: "purchase",
          eventId: trackingEvtId,
          orderId,
          orderNumber,
          value: subtotal + deliveryFee,
          currency: "BDT",
          customerPhone: normalizedPhone,
          customerName,
          district,
          items: verifiedItems.map((vi) => ({
            variantId: vi.variantId,
            sku: vi.sku,
            title: vi.sku,
            price: vi.unitPrice,
            quantity: vi.quantity,
          })),
        })
        .catch((err) => {
          logger.warn("Server tracking dispatch error", { error: err?.message, orderNumber });
        });

      return {
        id: orderId,
        orderNumber,
        customerName,
        customerPhone: normalizedPhone,
        customerAddress,
        district,
        thana,
        subtotal,
        deliveryFee,
        advancePaid,
        codAmount,
        status: orderStatus,
        riskScore: risk.riskScore,
        verificationType: orderVerification,
        channel,
        isCodLocked: codEval.isCodLocked,
        codLockReason: codEval.lockReason,
        advanceCourierChargeRequired: codEval.advanceRequired,
        advancePaymentStatus: codEval.paymentStatus,
        items: verifiedItems,
        createdAt,
      };
    });
  }

  /**
   * List paginated orders with filtering
   */
  async listOrders(tenantId: string, page = 1, limit = 20, status?: string, phone?: string, channel?: string, search?: string) {
    const offset = (page - 1) * limit;
    const pool = await getDbPool();
    const req = pool.request();
    req.input("TenantContext", tenantId);
    req.input("TenantId", tenantId);
    req.input("Limit", limit);
    req.input("Offset", offset);

    let whereClause = "WHERE o.TenantId = @TenantId";
    if (status) {
      req.input("Status", status);
      whereClause += " AND o.Status = @Status";
    }
    if (phone) {
      req.input("Phone", `%${phone}%`);
      whereClause += " AND o.CustomerPhone LIKE @Phone";
    }
    if (channel) {
      req.input("Channel", channel);
      whereClause += " AND o.Channel = @Channel";
    }
    if (search) {
      req.input("Search", `%${search}%`);
      whereClause += " AND (o.OrderNumber LIKE @Search OR o.CustomerPhone LIKE @Search OR o.CustomerName LIKE @Search)";
    }

    const countRes = await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantContext;
      SELECT COUNT(*) AS total FROM dbo.Orders o ${whereClause};
    `);
    const total = countRes.recordset[0]?.total || 0;

    const ordersRes = await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantContext;
      SELECT 
        o.Id, o.OrderNumber, o.CustomerName, o.CustomerPhone, o.CustomerAddress,
        o.District, o.Thana, o.Subtotal, o.DeliveryFee, o.AdvancePaid, o.CodAmount,
        o.Status, o.RiskScore, o.VerificationType, o.RtoReason, o.Channel,
        o.CreatedAt, o.UpdatedAt
      FROM dbo.Orders o
      ${whereClause}
      ORDER BY o.CreatedAt DESC
      OFFSET @Offset ROWS FETCH NEXT @Limit ROWS ONLY;
    `);

    // Normalize DB rows to camelCase DTOs for a stable API contract
    const items = (ordersRes.recordset || []).map((r: any) => ({
      id: r.Id,
      orderNumber: r.OrderNumber,
      customerName: r.CustomerName,
      customerPhone: r.CustomerPhone,
      customerAddress: r.CustomerAddress,
      district: r.District,
      thana: r.Thana,
      subtotal: Number(r.Subtotal),
      deliveryFee: Number(r.DeliveryFee),
      advancePaid: Number(r.AdvancePaid),
      codAmount: Number(r.CodAmount),
      status: r.Status,
      riskScore: Number(r.RiskScore),
      verificationType: r.VerificationType,
      rtoReason: r.RtoReason,
      channel: r.Channel,
      createdAt: r.CreatedAt,
      updatedAt: r.UpdatedAt,
    }));

    return {
      items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Get single order by ID with line items, consignment & payment history
   */
  async getOrderById(tenantId: string, orderId: string) {
    const pool = await getDbPool();
    const req = pool.request();
    req.input("TenantContext", tenantId);
    req.input("TenantId", tenantId);
    req.input("OrderId", orderId);

    const result = await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantContext;

      -- Order Master
      SELECT * FROM dbo.Orders WHERE Id = @OrderId AND TenantId = @TenantId;

      -- Line Items joined with Variant & Product title
      SELECT 
        oi.Id, oi.VariantId, oi.Quantity, oi.UnitPrice, oi.Subtotal, oi.IsReturned,
        v.Sku, v.Title AS VariantTitle, p.Title AS ProductTitle
      FROM dbo.OrderItems oi
      INNER JOIN dbo.ProductVariants v ON oi.VariantId = v.Id
      INNER JOIN dbo.Products p ON v.ProductId = p.Id
      WHERE oi.OrderId = @OrderId AND oi.TenantId = @TenantId;

      -- Consignment tracking
      SELECT * FROM dbo.CourierConsignments WHERE OrderId = @OrderId AND TenantId = @TenantId;

      -- MFS payment transactions
      SELECT * FROM dbo.MfsTransactions WHERE OrderId = @OrderId AND TenantId = @TenantId;
    `);

    const recordsets: any = result.recordsets;
    if (!recordsets || !recordsets[0] || recordsets[0].length === 0) {
      throw new NotFoundError("Order not found", "ORDER_NOT_FOUND");
    }

    const order = recordsets[0][0];
    order.Items = recordsets[1] || [];
    order.Consignments = recordsets[2] || [];
    order.Transactions = recordsets[3] || [];

    return order;
  }

  /**
   * State Machine Status Transition
   */
  async updateStatus(
    tenantId: string,
    orderId: string,
    targetStatus: OrderStatus,
    userId?: string,
    rtoReason?: string,
    note?: string,
    correlationId?: string
  ) {
    const pool = await getDbPool();
    const req = pool.request();
    req.input("TenantContext", tenantId);
    req.input("TenantId", tenantId);
    req.input("OrderId", orderId);

    // Fetch current status
    const currentRes = await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantContext;
      SELECT Status FROM dbo.Orders WHERE Id = @OrderId AND TenantId = @TenantId;
    `);

    if (currentRes.recordset.length === 0) {
      throw new NotFoundError("Order not found", "ORDER_NOT_FOUND");
    }

    const currentStatus: OrderStatus = currentRes.recordset[0].Status;

    // Validate State Machine
    validateStateTransition(currentStatus, targetStatus);

    // Update status in SQL Server
    req.input("TargetStatus", targetStatus);
    req.input("RtoReason", rtoReason || null);

    await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantContext;

      UPDATE dbo.Orders
      SET Status = @TargetStatus,
          RtoReason = COALESCE(@RtoReason, RtoReason),
          UpdatedAt = SYSUTCDATETIME()
      WHERE Id = @OrderId AND TenantId = @TenantId;

      INSERT INTO dbo.AuditLogs (TenantId, UserId, Action, EntityType, EntityId, OldValue, NewValue, CorrelationId)
      VALUES (
        @TenantId,
        ${userId ? `'${userId}'` : "NULL"},
        'ORDER_STATUS_CHANGED',
        'Orders',
        @OrderId,
        '${JSON.stringify({ status: currentStatus })}',
        '${JSON.stringify({ status: targetStatus, rtoReason, note })}',
        ${correlationId ? `'${correlationId}'` : "NULL"}
      );
    `);

    logger.info(`Order ${orderId} transitioned: ${currentStatus} -> ${targetStatus}`);

    return {
      orderId,
      previousStatus: currentStatus,
      currentStatus: targetStatus,
    };
  }

  /**
   * Log CSR Manual Call Verification outcome
   */
  async logCallOutcome(
    tenantId: string,
    orderId: string,
    userId: string | undefined,
    outcome: string,
    notes?: string,
    correlationId?: string
  ) {
    const pool = await getDbPool();
    const req = pool.request();
    req.input("TenantContext", tenantId);
    req.input("TenantId", tenantId);
    req.input("OrderId", orderId);

    const orderRes = await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantContext;
      SELECT Status FROM dbo.Orders WHERE Id = @OrderId AND TenantId = @TenantId;
    `);

    if (orderRes.recordset.length === 0) {
      throw new NotFoundError("Order not found", "ORDER_NOT_FOUND");
    }

    let newStatus: string | null = null;
    if (outcome === "CONFIRMED_BY_CUSTOMER") {
      newStatus = "CONFIRMED";
    } else if (outcome === "CUSTOMER_CANCELLED" || outcome === "NUMBER_INVALID") {
      newStatus = "CANCELLED";
    }

    if (newStatus) {
      await req.query(`
        EXEC sp_set_session_context @key = N'TenantId', @value = @TenantContext;
        UPDATE dbo.Orders
        SET Status = '${newStatus}',
            VerificationType = 'MANUAL_CSR',
            UpdatedAt = SYSUTCDATETIME()
        WHERE Id = @OrderId AND TenantId = @TenantId;
      `);
    }

    // Write to AuditLogs
    await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantContext;
      INSERT INTO dbo.AuditLogs (TenantId, UserId, Action, EntityType, EntityId, NewValue, CorrelationId)
      VALUES (
        @TenantId,
        ${userId ? `'${userId}'` : "NULL"},
        'CSR_CALL_LOGGED',
        'Orders',
        @OrderId,
        '${JSON.stringify({ outcome, notes, statusAdvancedTo: newStatus })}',
        ${correlationId ? `'${correlationId}'` : "NULL"}
      );
    `);

    return {
      orderId,
      outcome,
      status: newStatus || orderRes.recordset[0].Status,
    };
  }
}

export const ordersService = new OrdersService();
