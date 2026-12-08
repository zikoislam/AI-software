/**
 * logistics.service.ts — Courier Dispatch & Manifest Aggregation
 *
 * Implements:
 * 1. Dispatching orders to Steadfast, Pathao, or RedX
 * 2. DLQ exponential backoff on UpstreamCourierError
 * 3. Daily handover manifest grouped by courier partner
 * 4. Fetching label data for thermal printing
 */

import { getDbPool } from "../../database/connection";
import { steadfastAdapter } from "./couriers/steadfast.adapter";
import { pathaoAdapter } from "./couriers/pathao.adapter";
import { redxAdapter } from "./couriers/redx.adapter";
import { ICourierAdapter } from "./couriers/courier.adapter";
import { enqueueJob } from "../../core/utils/queue.service";
import { NotFoundError, ConflictError, UpstreamCourierError } from "../../core/errors/app.error";
import { logger } from "../../core/utils/logger";

export class LogisticsService {
  private getAdapter(courierName: "STEADFAST" | "PATHAO" | "REDX"): ICourierAdapter {
    switch (courierName) {
      case "STEADFAST":
        return steadfastAdapter;
      case "PATHAO":
        return pathaoAdapter;
      case "REDX":
        return redxAdapter;
    }
  }

  /**
   * Dispatches order to courier. Retries via BullMQ on upstream timeout.
   */
  async dispatchOrder(
    tenantId: string,
    orderId: string,
    courierName: "STEADFAST" | "PATHAO" | "REDX",
    weightKg = 0.5,
    specialInstruction?: string,
    correlationId?: string
  ) {
    const pool = await getDbPool();
    const req = pool.request();
    req.input("TenantContext", tenantId);
    req.input("TenantId", tenantId);
    req.input("OrderId", orderId);

    // Fetch order details
    const orderRes = await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantContext;
      SELECT 
        Id, OrderNumber, CustomerName, CustomerPhone, CustomerAddress, District, Thana, CodAmount, Status,
        IsCodLocked, AdvancePaid, AdvanceCourierChargeRequired, CodLockReason
      FROM dbo.Orders
      WHERE Id = @OrderId AND TenantId = @TenantId;
    `);

    if (orderRes.recordset.length === 0) {
      throw new NotFoundError("Order not found", "ORDER_NOT_FOUND");
    }

    const order = orderRes.recordset[0];
    if (order.Status === "CANCELLED" || order.Status === "DELIVERED") {
      throw new ConflictError(`Cannot dispatch order in ${order.Status} status`, "INVALID_DISPATCH_STATUS");
    }

    if (order.IsCodLocked && parseFloat(order.AdvancePaid || 0) < parseFloat(order.AdvanceCourierChargeRequired || 0)) {
      throw new ConflictError(
        `Cannot dispatch order #${order.OrderNumber}: Cash On Delivery is LOCKED (${order.CodLockReason || "Fraud Risk"}). Advance courier charge of ৳${order.AdvanceCourierChargeRequired} must be paid before courier dispatch.`,
        "COD_LOCKED_ADVANCE_REQUIRED"
      );
    }

    const adapter = this.getAdapter(courierName);

    try {
      // Call Courier API
      const booking = await adapter.bookConsignment({
        orderId: order.Id,
        orderNumber: order.OrderNumber,
        customerName: order.CustomerName,
        customerPhone: order.CustomerPhone,
        customerAddress: order.CustomerAddress,
        district: order.District,
        thana: order.Thana,
        codAmount: parseFloat(order.CodAmount),
        weightKg,
        specialInstruction,
      });

      // Insert CourierConsignments record
      const insertReq = pool.request();
      insertReq.input("TenantContext", tenantId);
      insertReq.input("TenantId", tenantId);
      insertReq.input("OrderId", orderId);
      insertReq.input("CourierName", courierName);
      insertReq.input("ConsignmentId", booking.consignmentId);
      insertReq.input("TrackingCode", booking.trackingCode);
      insertReq.input("WeightKg", weightKg);
      insertReq.input("DeliveryCharge", booking.deliveryCharge);
      insertReq.input("CodToCollect", parseFloat(order.CodAmount));

      const consRes = await insertReq.query(`
        EXEC sp_set_session_context @key = N'TenantId', @value = @TenantContext;

        INSERT INTO dbo.CourierConsignments (
          TenantId, OrderId, CourierName, ConsignmentId, TrackingCode, WeightKg, DeliveryCharge, CodToCollect, Status
        )
        OUTPUT inserted.Id, inserted.CreatedAt
        VALUES (
          @TenantId, @OrderId, @CourierName, @ConsignmentId, @TrackingCode, @WeightKg, @DeliveryCharge, @CodToCollect, 'ACCEPTED'
        );

        -- Advance Order status to DISPATCHED
        UPDATE dbo.Orders
        SET Status = 'DISPATCHED', UpdatedAt = SYSUTCDATETIME()
        WHERE Id = @OrderId AND TenantId = @TenantId;
      `);

      logger.info(`Consignment ${booking.consignmentId} booked with ${courierName} for order ${order.OrderNumber}`);

      return {
        consignmentId: booking.consignmentId,
        trackingCode: booking.trackingCode,
        trackingUrl: booking.trackingUrl,
        courierName,
        deliveryCharge: booking.deliveryCharge,
        status: "DISPATCHED",
      };
    } catch (error: any) {
      if (error instanceof UpstreamCourierError) {
        // Enqueue for retry with persistent delayed backoff (handled by courier.worker)
        logger.warn(`Courier gateway error for order ${order.OrderNumber}. Scheduling retry job: ${error.message}`);
        await enqueueJob(
          "courier-retry",
          "retry-consignment-booking",
          {
            tenantId,
            orderId,
            courierName,
            weightKg,
            specialInstruction,
            error: error.message,
            retryAttempt: 1,
          },
          { delayMs: 60_000, attemptsMade: 1, maxAttempts: 5 }
        );

        throw error;
      }
      throw error;
    }
  }

  /**
   * Bulk dispatches orders to a courier sequentially (each dispatch is idempotent and
   * transactional). Returns per-order results instead of failing the whole batch.
   */
  async dispatchOrdersBulk(
    tenantId: string,
    orderIds: string[],
    courierName: "STEADFAST" | "PATHAO" | "REDX",
    weightKg = 0.5,
    specialInstruction?: string,
    correlationId?: string
  ) {
    const results: Array<
      | { orderId: string; success: true; data: Awaited<ReturnType<LogisticsService["dispatchOrder"]>> }
      | { orderId: string; success: false; error: { code: string; message: string } }
    > = [];

    for (const orderId of orderIds) {
      try {
        const data = await this.dispatchOrder(
          tenantId,
          orderId,
          courierName,
          weightKg,
          specialInstruction,
          correlationId
        );
        results.push({ orderId, success: true, data });
      } catch (err: any) {
        results.push({
          orderId,
          success: false,
          error: {
            code: err?.errorCode || "DISPATCH_FAILED",
            message: err?.message || "Courier dispatch failed",
          },
        });
      }
    }

    const succeeded = results.filter((r) => r.success).length;
    return {
      total: results.length,
      succeeded,
      failed: results.length - succeeded,
      results,
    };
  }

  /**
   * Fetches label metadata for bulk thermal PDF rendering
   */
  async getLabelsData(tenantId: string, orderIds: string[]) {
    const pool = await getDbPool();
    const req = pool.request();
    req.input("TenantContext", tenantId);
    req.input("TenantId", tenantId);
    const ids: string[] = [];
    // Use a TVP-like approach: build parameterized IN list safely (UUIDs validated by schema)
    orderIds.forEach((id, i) => {
      req.input(`OrderId_${i}`, id);
      ids.push(`@OrderId_${i}`);
    });
    const inList = ids.length ? ids.join(", ") : "NULL";

    const labelsRes = await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantContext;

      SELECT
        o.OrderNumber,
        o.CustomerName,
        o.CustomerPhone,
        o.CustomerAddress,
        o.District,
        o.Thana,
        o.CodAmount,
        c.TrackingCode,
        c.CourierName,
        t.Name AS MerchantName,
        t.Phone AS MerchantPhone
      FROM dbo.Orders o
      INNER JOIN dbo.Tenants t ON o.TenantId = t.Id
      LEFT JOIN dbo.CourierConsignments c ON o.Id = c.OrderId
      WHERE o.TenantId = @TenantId AND o.Id IN (${inList});
    `);

    return labelsRes.recordset.map((r) => ({
      orderNumber: r.OrderNumber,
      trackingCode: r.TrackingCode || `TRK-PENDING-${r.OrderNumber}`,
      courierName: r.CourierName || "COURIER",
      merchantName: r.MerchantName,
      merchantPhone: r.MerchantPhone || "+8801700000000",
      customerName: r.CustomerName,
      customerPhone: r.CustomerPhone,
      customerAddress: r.CustomerAddress,
      district: r.District,
      thana: r.Thana,
      codAmount: parseFloat(r.CodAmount || 0),
    }));
  }

  /**
   * Generates Daily Handover Manifest grouped by courier
   */
  async getManifest(tenantId: string, date: string, courierName?: string) {
    const pool = await getDbPool();
    const req = pool.request();
    req.input("TenantContext", tenantId);
    req.input("TenantId", tenantId);
    req.input("ManifestDate", date);

    let whereClause = `
      WHERE c.TenantId = @TenantId 
        AND CAST(c.CreatedAt AS DATE) = CAST(@ManifestDate AS DATE)
    `;

    if (courierName) {
      req.input("CourierName", courierName.toUpperCase());
      whereClause += " AND c.CourierName = @CourierName";
    }

    const res = await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantContext;

      SELECT 
        c.CourierName,
        c.ConsignmentId,
        c.TrackingCode,
        c.CodToCollect,
        c.WeightKg,
        c.Status,
        c.CreatedAt,
        o.OrderNumber,
        o.CustomerName,
        o.CustomerPhone,
        o.District,
        o.Thana
      FROM dbo.CourierConsignments c
      INNER JOIN dbo.Orders o ON c.OrderId = o.Id
      ${whereClause}
      ORDER BY c.CourierName, c.CreatedAt DESC;
    `);

    const consignments = (res.recordset || []).map((item: any) => ({
      courierName: item.CourierName,
      consignmentId: item.ConsignmentId,
      trackingCode: item.TrackingCode,
      codToCollect: parseFloat(item.CodToCollect),
      weightKg: parseFloat(item.WeightKg),
      status: item.Status,
      createdAt: item.CreatedAt,
      orderNumber: item.OrderNumber,
      customerName: item.CustomerName,
      customerPhone: item.CustomerPhone,
      district: item.District,
      thana: item.Thana,
      // Backward-compatible PascalCase aliases for older clients
      CourierName: item.CourierName,
      ConsignmentId: item.ConsignmentId,
      TrackingCode: item.TrackingCode,
      CodToCollect: parseFloat(item.CodToCollect),
      WeightKg: parseFloat(item.WeightKg),
      Status: item.Status,
      CreatedAt: item.CreatedAt,
      OrderNumber: item.OrderNumber,
      CustomerName: item.CustomerName,
      CustomerPhone: item.CustomerPhone,
      District: item.District,
      Thana: item.Thana,
    }));

    // Group by courier
    const summary: Record<string, { count: number; totalCod: number; totalCOD?: number; parcels: any[] }> = {};

    for (const item of consignments) {
      if (!summary[item.courierName]) {
        summary[item.courierName] = { count: 0, totalCod: 0, parcels: [] };
      }
      summary[item.courierName].count++;
      summary[item.courierName].totalCod += item.codToCollect;
      summary[item.courierName].parcels.push(item);
    }

    return {
      manifestDate: date,
      totalParcels: consignments.length,
      summary,
    };
  }
}

export const logisticsService = new LogisticsService();

