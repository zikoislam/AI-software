/**
 * reports.service.ts — Executive Analytics & Courier Remittance Audit Engine (Phase 11 hardened)
 *
 * Implements:
 * 1. Executive KPI with real time-series and dimensional breakdowns (channel, status)
 * 2. Remittance audit with pagination, summary totals, and improved discrepancy semantics
 * 3. Strict tenant isolation via SQL Server RLS / SESSION_CONTEXT
 */

import sql from "mssql";
import { getDbPool } from "../../database/connection";
import { logger } from "../../core/utils/logger";

export interface ExecutiveKpiResult {
  dateRange: {
    from: string;
    to: string;
  };
  metrics: {
    totalOrders: number;
    grossRevenue: number;
    totalAdvanceCollected: number;
    deliveredOrders: number;
    rtoReturnedOrders: number;
    rtoInitiatedOrders: number;
    cancelledOrders: number;
    pendingOrders: number;
    confirmedOrders: number;
    processingOrders: number;
    dispatchedOrders: number;
    rtoRatePercent: number;
    deliverySuccessRatePercent: number;
  };
  timeSeries: Array<{
    bucketStart: string;
    bucketLabel: string;
    totalOrders: number;
    grossRevenue: number;
    totalAdvanceCollected: number;
    deliveredOrders: number;
    rtoReturnedOrders: number;
  }>;
  channelBreakdown: Array<{
    channel: string;
    totalOrders: number;
    grossRevenue: number;
    deliveredOrders: number;
    rtoReturnedOrders: number;
  }>;
  statusBreakdown: Array<{
    status: string;
    count: number;
  }>;
  meta: {
    granularity: "day" | "week";
    dataSource: "orders_aggregates";
    notes: string[];
  };
}

export interface DiscrepancyItem {
  consignmentRowId: string;
  orderId: string;
  courierName: string;
  consignmentId: string | null;
  trackingCode: string | null;
  codToCollect: number;
  deliveryCharge: number;
  expectedPayout: number;
  remittedAmount: number;
  discrepancy: number;
  discrepancyAbs: number;
  remittanceStatus: string;
  consignmentStatus: string;
  orderStatus: string;
  createdAt: string;
  reason: string;
}

export interface TotalReportingResult {
  dateRange: {
    from: string;
    to: string;
  };
  pnl: {
    grossRevenue: number;
    totalDiscounts: number;
    netSalesRevenue: number;
    totalCogs: number;
    grossProfit: number;
    grossMarginPercent: number;
    courierFreightPaid: number;
    customerDeliveryFeeCollected: number;
    netFreightExpense: number;
    rtoCostLeakage: number;
    netProfit: number;
    netMarginPercent: number;
  };
  fulfillment: {
    totalOrders: number;
    deliveredOrders: number;
    deliverySuccessRatePercent: number;
    rtoReturnedOrders: number;
    rtoRatePercent: number;
    inTransitOrders: number;
    cancelledOrders: number;
    pendingOrders: number;
  };
  topProducts: Array<{
    productId: string;
    productTitle: string;
    sku: string;
    unitsSold: number;
    totalRevenue: number;
    totalCogs: number;
    grossProfit: number;
    marginPercent: number;
  }>;
  channelPerformance: Array<{
    channel: string;
    totalOrders: number;
    grossRevenue: number;
    deliveredOrders: number;
    rtoReturnedOrders: number;
    deliverySuccessRatePercent: number;
    rtoRatePercent: number;
  }>;
  dailyTrend: Array<{
    date: string;
    label: string;
    grossRevenue: number;
    totalOrders: number;
    deliveredOrders: number;
    rtoOrders: number;
  }>;
}

export interface RemittanceAuditResult {
  dateRange: {
    from: string | null;
    to: string | null;
  };
  summary: {
    unreconciledCount: number;
    totalDiscrepancyAmount: number;
    totalShortfallAmount: number;
    totalOverpaymentAmount: number;
  };
  unreconciledCount: number; // backward-compatible alias
  totalDiscrepancyAmount: number; // backward-compatible alias
  discrepancies: DiscrepancyItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  meta: {
    dateBasis: "consignment_created_at";
    dataSource: "courier_consignment_vs_expected_payout";
    notes: string[];
  };
}

export interface RemittanceAuditQuery {
  dateFrom?: string;
  dateTo?: string;
  page: number;
  limit: number;
  courierName?: "STEADFAST" | "PATHAO" | "REDX";
}

function round2(n: number): number {
  return Number(Number(n || 0).toFixed(2));
}

function pickGranularity(dateFrom: string, dateTo: string): "day" | "week" {
  const diffDays = (new Date(dateTo).getTime() - new Date(dateFrom).getTime()) / (24 * 3600 * 1000);
  return diffDays > 45 ? "week" : "day";
}

export class ReportsService {
  async getExecutiveKpi(tenantId: string, dateFrom: string, dateTo: string): Promise<ExecutiveKpiResult> {
    const pool = await getDbPool();
    const req = pool.request();
    const granularity = pickGranularity(dateFrom, dateTo);

    req.input("TenantId", sql.UniqueIdentifier, tenantId);
    req.input("DateFrom", sql.DateTimeOffset, new Date(dateFrom).toISOString());
    req.input("DateTo", sql.DateTimeOffset, new Date(dateTo).toISOString());

    const result = await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantId;

      SELECT
        COUNT(*) AS TotalOrders,
        ISNULL(SUM(Subtotal), 0) AS GrossRevenue,
        ISNULL(SUM(AdvancePaid), 0) AS TotalAdvanceCollected,
        COUNT(CASE WHEN Status = 'DELIVERED' THEN 1 END) AS DeliveredOrders,
        COUNT(CASE WHEN Status = 'RTO_RETURNED' THEN 1 END) AS RtoReturnedOrders,
        COUNT(CASE WHEN Status = 'RTO_INITIATED' THEN 1 END) AS RtoInitiatedOrders,
        COUNT(CASE WHEN Status = 'CANCELLED' THEN 1 END) AS CancelledOrders,
        COUNT(CASE WHEN Status = 'PENDING' THEN 1 END) AS PendingOrders,
        COUNT(CASE WHEN Status = 'CONFIRMED' THEN 1 END) AS ConfirmedOrders,
        COUNT(CASE WHEN Status = 'PROCESSING' THEN 1 END) AS ProcessingOrders,
        COUNT(CASE WHEN Status = 'DISPATCHED' THEN 1 END) AS DispatchedOrders
      FROM dbo.Orders
      WHERE TenantId = @TenantId
        AND CreatedAt >= @DateFrom
        AND CreatedAt <= @DateTo;

      SELECT
        CAST(DATEADD(${granularity === "week" ? "WEEK, DATEDIFF(WEEK, 0, CAST(CreatedAt AS DATETIME)), 0" : "DAY, DATEDIFF(DAY, 0, CreatedAt), 0"}) AS DATE) AS BucketDate,
        COUNT(*) AS TotalOrders,
        ISNULL(SUM(Subtotal), 0) AS GrossRevenue,
        ISNULL(SUM(AdvancePaid), 0) AS TotalAdvanceCollected,
        COUNT(CASE WHEN Status = 'DELIVERED' THEN 1 END) AS DeliveredOrders,
        COUNT(CASE WHEN Status = 'RTO_RETURNED' THEN 1 END) AS RtoReturnedOrders
      FROM dbo.Orders
      WHERE TenantId = @TenantId
        AND CreatedAt >= @DateFrom
        AND CreatedAt <= @DateTo
      GROUP BY CAST(DATEADD(${granularity === "week" ? "WEEK, DATEDIFF(WEEK, 0, CAST(CreatedAt AS DATETIME)), 0" : "DAY, DATEDIFF(DAY, 0, CreatedAt), 0"}) AS DATE)
      ORDER BY BucketDate ASC;

      SELECT
        Channel,
        COUNT(*) AS TotalOrders,
        ISNULL(SUM(Subtotal), 0) AS GrossRevenue,
        COUNT(CASE WHEN Status = 'DELIVERED' THEN 1 END) AS DeliveredOrders,
        COUNT(CASE WHEN Status = 'RTO_RETURNED' THEN 1 END) AS RtoReturnedOrders
      FROM dbo.Orders
      WHERE TenantId = @TenantId
        AND CreatedAt >= @DateFrom
        AND CreatedAt <= @DateTo
      GROUP BY Channel
      ORDER BY TotalOrders DESC;

      SELECT
        Status,
        COUNT(*) AS CountValue
      FROM dbo.Orders
      WHERE TenantId = @TenantId
        AND CreatedAt >= @DateFrom
        AND CreatedAt <= @DateTo
      GROUP BY Status
      ORDER BY CountValue DESC;
    `);

    const sets = result.recordsets as any[];
    const summary = (sets?.[0]?.[0] || {}) as any;
    const seriesRows = (sets?.[1] || []) as any[];
    const channelRows = (sets?.[2] || []) as any[];
    const statusRows = (sets?.[3] || []) as any[];

    const totalOrders = Number(summary.TotalOrders || 0);
    const deliveredOrders = Number(summary.DeliveredOrders || 0);
    const rtoReturnedOrders = Number(summary.RtoReturnedOrders || 0);

    const metrics = {
      totalOrders,
      grossRevenue: round2(summary.GrossRevenue || 0),
      totalAdvanceCollected: round2(summary.TotalAdvanceCollected || 0),
      deliveredOrders,
      rtoReturnedOrders,
      rtoInitiatedOrders: Number(summary.RtoInitiatedOrders || 0),
      cancelledOrders: Number(summary.CancelledOrders || 0),
      pendingOrders: Number(summary.PendingOrders || 0),
      confirmedOrders: Number(summary.ConfirmedOrders || 0),
      processingOrders: Number(summary.ProcessingOrders || 0),
      dispatchedOrders: Number(summary.DispatchedOrders || 0),
      rtoRatePercent: totalOrders > 0 ? round2((rtoReturnedOrders / totalOrders) * 100) : 0,
      deliverySuccessRatePercent: totalOrders > 0 ? round2((deliveredOrders / totalOrders) * 100) : 0,
    };

    const timeSeries = seriesRows.map((r: any) => {
      const d = new Date(r.BucketDate);
      const iso = d.toISOString();
      const label =
        granularity === "week"
          ? `Wk of ${d.toISOString().slice(0, 10)}`
          : d.toISOString().slice(0, 10);
      return {
        bucketStart: iso,
        bucketLabel: label,
        totalOrders: Number(r.TotalOrders || 0),
        grossRevenue: round2(r.GrossRevenue || 0),
        totalAdvanceCollected: round2(r.TotalAdvanceCollected || 0),
        deliveredOrders: Number(r.DeliveredOrders || 0),
        rtoReturnedOrders: Number(r.RtoReturnedOrders || 0),
      };
    });

    const channelBreakdown = channelRows.map((r: any) => ({
      channel: String(r.Channel || "UNKNOWN"),
      totalOrders: Number(r.TotalOrders || 0),
      grossRevenue: round2(r.GrossRevenue || 0),
      deliveredOrders: Number(r.DeliveredOrders || 0),
      rtoReturnedOrders: Number(r.RtoReturnedOrders || 0),
    }));

    const statusBreakdown = statusRows.map((r: any) => ({
      status: String(r.Status || "UNKNOWN"),
      count: Number(r.CountValue || 0),
    }));

    logger.info("Executive KPI calculated", {
      tenantId,
      dateFrom,
      dateTo,
      granularity,
      totalOrders: metrics.totalOrders,
      grossRevenue: metrics.grossRevenue,
      seriesBuckets: timeSeries.length,
      channels: channelBreakdown.length,
    });

    return {
      dateRange: { from: dateFrom, to: dateTo },
      metrics,
      timeSeries,
      channelBreakdown,
      statusBreakdown,
      meta: {
        granularity,
        dataSource: "orders_aggregates",
        notes: [
          "Rates are calculated over all orders in the selected period (CreatedAt).",
          "Time-series and channel breakdown are aggregated from dbo.Orders (not estimated).",
        ],
      },
    };
  }

  async getRemittanceAudit(tenantId: string, query: RemittanceAuditQuery): Promise<RemittanceAuditResult> {
    const pool = await getDbPool();
    const req = pool.request();
    const page = Math.max(1, Number(query.page || 1));
    const limit = Math.min(5000, Math.max(1, Number(query.limit || 50)));
    const offset = (page - 1) * limit;

    req.input("TenantId", sql.UniqueIdentifier, tenantId);
    req.input("DateFrom", sql.DateTimeOffset, query.dateFrom ? new Date(query.dateFrom).toISOString() : null);
    req.input("DateTo", sql.DateTimeOffset, query.dateTo ? new Date(query.dateTo).toISOString() : null);
    req.input("CourierName", sql.NVarChar(50), query.courierName || null);
    req.input("Offset", sql.Int, offset);
    req.input("Limit", sql.Int, limit);

    const result = await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantId;

      ;WITH Base AS (
        SELECT
          c.Id AS ConsignmentRowId,
          c.OrderId,
          c.CourierName,
          c.ConsignmentId,
          c.TrackingCode,
          c.CodToCollect,
          c.DeliveryCharge,
          c.RemittedAmount,
          c.RemittanceStatus,
          c.Status AS ConsignmentStatus,
          c.CreatedAt,
          o.Status AS OrderStatus,
          CAST((c.CodToCollect - c.DeliveryCharge) AS DECIMAL(18,2)) AS ExpectedPayout,
          CAST((c.RemittedAmount - (c.CodToCollect - c.DeliveryCharge)) AS DECIMAL(18,2)) AS Discrepancy
        FROM dbo.CourierConsignments c
        INNER JOIN dbo.Orders o ON c.OrderId = o.Id AND c.TenantId = o.TenantId
        WHERE c.TenantId = @TenantId
          AND (c.Status = 'DELIVERED' OR o.Status = 'DELIVERED')
          AND c.RemittedAmount <> (c.CodToCollect - c.DeliveryCharge)
          AND (@DateFrom IS NULL OR c.CreatedAt >= @DateFrom)
          AND (@DateTo IS NULL OR c.CreatedAt <= @DateTo)
          AND (@CourierName IS NULL OR c.CourierName = @CourierName)
      )
      SELECT
        (SELECT COUNT(*) FROM Base) AS TotalCount,
        (SELECT ISNULL(SUM(Discrepancy), 0) FROM Base) AS TotalDiscrepancyAmount,
        (SELECT ISNULL(SUM(CASE WHEN Discrepancy < 0 THEN Discrepancy ELSE 0 END), 0) FROM Base) AS TotalShortfallAmount,
        (SELECT ISNULL(SUM(CASE WHEN Discrepancy > 0 THEN Discrepancy ELSE 0 END), 0) FROM Base) AS TotalOverpaymentAmount;

      ;WITH Base AS (
        SELECT
          c.Id AS ConsignmentRowId,
          c.OrderId,
          c.CourierName,
          c.ConsignmentId,
          c.TrackingCode,
          c.CodToCollect,
          c.DeliveryCharge,
          c.RemittedAmount,
          c.RemittanceStatus,
          c.Status AS ConsignmentStatus,
          c.CreatedAt,
          o.Status AS OrderStatus,
          CAST((c.CodToCollect - c.DeliveryCharge) AS DECIMAL(18,2)) AS ExpectedPayout,
          CAST((c.RemittedAmount - (c.CodToCollect - c.DeliveryCharge)) AS DECIMAL(18,2)) AS Discrepancy
        FROM dbo.CourierConsignments c
        INNER JOIN dbo.Orders o ON c.OrderId = o.Id AND c.TenantId = o.TenantId
        WHERE c.TenantId = @TenantId
          AND (c.Status = 'DELIVERED' OR o.Status = 'DELIVERED')
          AND c.RemittedAmount <> (c.CodToCollect - c.DeliveryCharge)
          AND (@DateFrom IS NULL OR c.CreatedAt >= @DateFrom)
          AND (@DateTo IS NULL OR c.CreatedAt <= @DateTo)
          AND (@CourierName IS NULL OR c.CourierName = @CourierName)
      )
      SELECT *
      FROM Base
      ORDER BY CreatedAt DESC
      OFFSET @Offset ROWS FETCH NEXT @Limit ROWS ONLY;
    `);

    const sets = result.recordsets as any[];
    const summaryRow = (sets?.[0]?.[0] || {}) as any;
    const rows = (sets?.[1] || []) as any[];

    const discrepancies: DiscrepancyItem[] = rows.map((r: any) => {
      const codToCollect = round2(r.CodToCollect);
      const deliveryCharge = round2(r.DeliveryCharge);
      const expectedPayout = round2(r.ExpectedPayout);
      const remittedAmount = round2(r.RemittedAmount);
      const discrepancy = round2(r.Discrepancy);
      const remittanceStatus = String(r.RemittanceStatus || "UNPAID");

      let reason = "Courier remittance payout does not match expected COD less delivery charge";
      if (remittedAmount === 0 && remittanceStatus === "UNPAID") {
        reason = "Remittance not received yet (UNPAID)";
      } else if (remittedAmount === 0) {
        reason = "Zero remittance recorded against delivered consignment";
      } else if (remittanceStatus === "PARTIAL" && discrepancy < 0) {
        reason = "Partial remittance received; shortfall remains";
      } else if (discrepancy < 0) {
        reason = "Carrier shortfall (possible fee/weight adjustment or underpayment)";
      } else if (discrepancy > 0) {
        reason = "Carrier overpayment or adjustment credit";
      }

      return {
        consignmentRowId: r.ConsignmentRowId,
        orderId: r.OrderId,
        courierName: r.CourierName,
        consignmentId: r.ConsignmentId || null,
        trackingCode: r.TrackingCode || null,
        codToCollect,
        deliveryCharge,
        expectedPayout,
        remittedAmount,
        discrepancy,
        discrepancyAbs: round2(Math.abs(discrepancy)),
        remittanceStatus,
        consignmentStatus: String(r.ConsignmentStatus || ""),
        orderStatus: String(r.OrderStatus || ""),
        createdAt: new Date(r.CreatedAt).toISOString(),
        reason,
      };
    });

    const total = Number(summaryRow.TotalCount || 0);
    const totalDiscrepancyAmount = round2(summaryRow.TotalDiscrepancyAmount || 0);
    const summary = {
      unreconciledCount: total,
      totalDiscrepancyAmount,
      totalShortfallAmount: round2(summaryRow.TotalShortfallAmount || 0),
      totalOverpaymentAmount: round2(summaryRow.TotalOverpaymentAmount || 0),
    };

    logger.info("Remittance audit calculated", {
      tenantId,
      dateFrom: query.dateFrom || null,
      dateTo: query.dateTo || null,
      courierName: query.courierName || null,
      page,
      limit,
      unreconciledCount: summary.unreconciledCount,
      totalDiscrepancyAmount: summary.totalDiscrepancyAmount,
    });

    return {
      dateRange: { from: query.dateFrom || null, to: query.dateTo || null },
      summary,
      unreconciledCount: summary.unreconciledCount,
      totalDiscrepancyAmount: summary.totalDiscrepancyAmount,
      discrepancies,
      pagination: {
        page,
        limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      },
      meta: {
        dateBasis: "consignment_created_at",
        dataSource: "courier_consignment_vs_expected_payout",
        notes: [
          "Audit compares RemittedAmount against (CodToCollect - DeliveryCharge) for delivered consignments/orders.",
          "Date filters are applied on CourierConsignments.CreatedAt (consignment record date).",
          "Results are paginated; summary totals reflect all matching discrepancies in range.",
        ],
      },
    };
  }

  async getTotalReporting(tenantId: string, dateFrom: string, dateTo: string): Promise<TotalReportingResult> {
    const pool = await getDbPool();
    const req = pool.request();

    req.input("TenantId", sql.UniqueIdentifier, tenantId);
    req.input("DateFrom", sql.DateTimeOffset, new Date(dateFrom).toISOString());
    req.input("DateTo", sql.DateTimeOffset, new Date(dateTo).toISOString());

    const result = await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantId;

      -- 1. Orders Summary & P&L high level
      SELECT
        COUNT(*) AS TotalOrders,
        ISNULL(SUM(CASE WHEN Status != 'CANCELLED' THEN Subtotal ELSE 0 END), 0) AS GrossRevenue,
        ISNULL(SUM(CASE WHEN Status != 'CANCELLED' THEN DiscountAmount ELSE 0 END), 0) AS TotalDiscounts,
        ISNULL(SUM(CASE WHEN Status != 'CANCELLED' THEN DeliveryFee ELSE 0 END), 0) AS CustomerDeliveryFeeCollected,
        COUNT(CASE WHEN Status = 'DELIVERED' THEN 1 END) AS DeliveredOrders,
        COUNT(CASE WHEN Status = 'RTO_RETURNED' THEN 1 END) AS RtoReturnedOrders,
        COUNT(CASE WHEN Status IN ('DISPATCHED', 'PROCESSING') THEN 1 END) AS InTransitOrders,
        COUNT(CASE WHEN Status = 'CANCELLED' THEN 1 END) AS CancelledOrders,
        COUNT(CASE WHEN Status = 'PENDING' THEN 1 END) AS PendingOrders
      FROM dbo.Orders
      WHERE TenantId = @TenantId
        AND CreatedAt >= @DateFrom
        AND CreatedAt <= @DateTo;

      -- 2. COGS calculation from OrderItems
      SELECT
        ISNULL(SUM(oi.Quantity * ISNULL(pv.CostPrice, ISNULL(p.CostPrice, 0))), 0) AS TotalCogs
      FROM dbo.OrderItems oi
      INNER JOIN dbo.Orders o ON oi.OrderId = o.Id AND oi.TenantId = o.TenantId
      LEFT JOIN dbo.ProductVariants pv ON oi.VariantId = pv.Id
      LEFT JOIN dbo.Products p ON pv.ProductId = p.Id
      WHERE o.TenantId = @TenantId
        AND o.CreatedAt >= @DateFrom
        AND o.CreatedAt <= @DateTo
        AND o.Status NOT IN ('CANCELLED', 'RTO_RETURNED');

      -- 3. Logistics Freight & RTO Leakage from CourierConsignments
      SELECT
        ISNULL(SUM(c.DeliveryCharge), 0) AS CourierFreightPaid,
        ISNULL(SUM(CASE WHEN o.Status = 'RTO_RETURNED' OR c.Status = 'RTO' THEN c.DeliveryCharge ELSE 0 END), 0) AS RtoCostLeakage
      FROM dbo.Orders o
      INNER JOIN dbo.CourierConsignments c ON o.Id = c.OrderId AND o.TenantId = c.TenantId
      WHERE o.TenantId = @TenantId
        AND o.CreatedAt >= @DateFrom
        AND o.CreatedAt <= @DateTo;

      -- 4. Top Selling Products (ordered by TotalRevenue DESC)
      SELECT TOP 10
        p.Id AS ProductId,
        p.Title AS ProductTitle,
        ISNULL(pv.Sku, 'DEFAULT') AS Sku,
        SUM(oi.Quantity) AS UnitsSold,
        ISNULL(SUM(oi.Subtotal), 0) AS TotalRevenue,
        ISNULL(SUM(oi.Quantity * ISNULL(pv.CostPrice, ISNULL(p.CostPrice, 0))), 0) AS TotalCogs,
        ISNULL(SUM(oi.Subtotal - (oi.Quantity * ISNULL(pv.CostPrice, ISNULL(p.CostPrice, 0)))), 0) AS GrossProfit
      FROM dbo.OrderItems oi
      INNER JOIN dbo.Orders o ON oi.OrderId = o.Id AND oi.TenantId = o.TenantId
      LEFT JOIN dbo.ProductVariants pv ON oi.VariantId = pv.Id
      LEFT JOIN dbo.Products p ON pv.ProductId = p.Id
      WHERE o.TenantId = @TenantId
        AND o.CreatedAt >= @DateFrom
        AND o.CreatedAt <= @DateTo
        AND o.Status NOT IN ('CANCELLED')
      GROUP BY p.Id, p.Title, pv.Sku
      ORDER BY TotalRevenue DESC;

      -- 5. Channel Breakdown
      SELECT
        Channel,
        COUNT(*) AS TotalOrders,
        ISNULL(SUM(Subtotal), 0) AS GrossRevenue,
        COUNT(CASE WHEN Status = 'DELIVERED' THEN 1 END) AS DeliveredOrders,
        COUNT(CASE WHEN Status = 'RTO_RETURNED' THEN 1 END) AS RtoReturnedOrders
      FROM dbo.Orders
      WHERE TenantId = @TenantId
        AND CreatedAt >= @DateFrom
        AND CreatedAt <= @DateTo
      GROUP BY Channel
      ORDER BY TotalOrders DESC;

      -- 6. Daily Trend
      SELECT
        CAST(DATEADD(DAY, DATEDIFF(DAY, 0, o.CreatedAt), 0) AS DATE) AS BucketDate,
        COUNT(*) AS TotalOrders,
        ISNULL(SUM(CASE WHEN o.Status != 'CANCELLED' THEN o.Subtotal ELSE 0 END), 0) AS GrossRevenue,
        COUNT(CASE WHEN o.Status = 'DELIVERED' THEN 1 END) AS DeliveredOrders,
        COUNT(CASE WHEN o.Status = 'RTO_RETURNED' THEN 1 END) AS RtoOrders
      FROM dbo.Orders o
      WHERE o.TenantId = @TenantId
        AND o.CreatedAt >= @DateFrom
        AND o.CreatedAt <= @DateTo
      GROUP BY CAST(DATEADD(DAY, DATEDIFF(DAY, 0, o.CreatedAt), 0) AS DATE)
      ORDER BY BucketDate ASC;
    `);

    const sets = result.recordsets as any[];
    const orderSummary = (sets?.[0]?.[0] || {}) as any;
    const cogsSummary = (sets?.[1]?.[0] || {}) as any;
    const courierSummary = (sets?.[2]?.[0] || {}) as any;
    const topProductRows = (sets?.[3] || []) as any[];
    const channelRows = (sets?.[4] || []) as any[];
    const trendRows = (sets?.[5] || []) as any[];

    const grossRevenue = round2(orderSummary.GrossRevenue || 0);
    const totalDiscounts = round2(orderSummary.TotalDiscounts || 0);
    const netSalesRevenue = round2(Math.max(0, grossRevenue - totalDiscounts));
    const totalCogs = round2(cogsSummary.TotalCogs || 0);
    const grossProfit = round2(netSalesRevenue - totalCogs);
    const grossMarginPercent = netSalesRevenue > 0 ? round2((grossProfit / netSalesRevenue) * 100) : 0;

    const courierFreightPaid = round2(courierSummary.CourierFreightPaid || 0);
    const customerDeliveryFeeCollected = round2(orderSummary.CustomerDeliveryFeeCollected || 0);
    const netFreightExpense = round2(Math.max(0, courierFreightPaid - customerDeliveryFeeCollected));
    const rtoCostLeakage = round2(courierSummary.RtoCostLeakage || 0);

    const netProfit = round2(grossProfit - netFreightExpense - rtoCostLeakage);
    const netMarginPercent = netSalesRevenue > 0 ? round2((netProfit / netSalesRevenue) * 100) : 0;

    const totalOrders = Number(orderSummary.TotalOrders || 0);
    const deliveredOrders = Number(orderSummary.DeliveredOrders || 0);
    const rtoReturnedOrders = Number(orderSummary.RtoReturnedOrders || 0);

    const deliverySuccessRatePercent = totalOrders > 0 ? round2((deliveredOrders / totalOrders) * 100) : 0;
    const rtoRatePercent = totalOrders > 0 ? round2((rtoReturnedOrders / totalOrders) * 100) : 0;

    const topProducts = topProductRows.map((r: any) => {
      const rev = round2(r.TotalRevenue || 0);
      const cogs = round2(r.TotalCogs || 0);
      const profit = round2(r.GrossProfit || 0);
      return {
        productId: String(r.ProductId),
        productTitle: String(r.ProductTitle || "Untitled Product"),
        sku: String(r.Sku || "DEFAULT"),
        unitsSold: Number(r.UnitsSold || 0),
        totalRevenue: rev,
        totalCogs: cogs,
        grossProfit: profit,
        marginPercent: rev > 0 ? round2((profit / rev) * 100) : 0,
      };
    });

    const channelPerformance = channelRows.map((r: any) => {
      const orders = Number(r.TotalOrders || 0);
      const deliv = Number(r.DeliveredOrders || 0);
      const rto = Number(r.RtoReturnedOrders || 0);
      return {
        channel: String(r.Channel || "UNKNOWN"),
        totalOrders: orders,
        grossRevenue: round2(r.GrossRevenue || 0),
        deliveredOrders: deliv,
        rtoReturnedOrders: rto,
        deliverySuccessRatePercent: orders > 0 ? round2((deliv / orders) * 100) : 0,
        rtoRatePercent: orders > 0 ? round2((rto / orders) * 100) : 0,
      };
    });

    const dailyTrend = trendRows.map((r: any) => {
      const d = new Date(r.BucketDate);
      return {
        date: d.toISOString(),
        label: d.toISOString().slice(0, 10),
        grossRevenue: round2(r.GrossRevenue || 0),
        totalOrders: Number(r.TotalOrders || 0),
        deliveredOrders: Number(r.DeliveredOrders || 0),
        rtoOrders: Number(r.RtoOrders || 0),
      };
    });

    logger.info("Total Reporting calculated", {
      tenantId,
      dateFrom,
      dateTo,
      grossRevenue,
      netProfit,
      rtoCostLeakage,
      topProductsCount: topProducts.length,
    });

    return {
      dateRange: { from: dateFrom, to: dateTo },
      pnl: {
        grossRevenue,
        totalDiscounts,
        netSalesRevenue,
        totalCogs,
        grossProfit,
        grossMarginPercent,
        courierFreightPaid,
        customerDeliveryFeeCollected,
        netFreightExpense,
        rtoCostLeakage,
        netProfit,
        netMarginPercent,
      },
      fulfillment: {
        totalOrders,
        deliveredOrders,
        deliverySuccessRatePercent,
        rtoReturnedOrders,
        rtoRatePercent,
        inTransitOrders: Number(orderSummary.InTransitOrders || 0),
        cancelledOrders: Number(orderSummary.CancelledOrders || 0),
        pendingOrders: Number(orderSummary.PendingOrders || 0),
      },
      topProducts,
      channelPerformance,
      dailyTrend,
    };
  }
}

export const reportsService = new ReportsService();

