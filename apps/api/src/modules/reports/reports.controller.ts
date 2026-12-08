/**
 * reports.controller.ts — Executive Analytics & Remittance Audit Controller
 */

import { Request, Response, NextFunction } from "express";
import { reportsService } from "./reports.service";
import { ExecutiveKpiQuerySchema, RemittanceAuditQuerySchema, TotalReportingQuerySchema } from "./reports.schema";

export class ReportsController {
  async getExecutiveKpi(req: Request, res: Response, next: NextFunction) {
    try {
      const query = ExecutiveKpiQuerySchema.parse(req.query);
      const result = await reportsService.getExecutiveKpi(
        req.tenantId!,
        query.dateFrom,
        query.dateTo
      );

      return res.status(200).json({
        success: true,
        data: result,
        meta: {
          correlationId: req.correlationId,
          timestamp: new Date().toISOString(),
        },
      });
    } catch (error) {
      return next(error);
    }
  }

  async getRemittanceAudit(req: Request, res: Response, next: NextFunction) {
    try {
      const query = RemittanceAuditQuerySchema.parse(req.query);
      const result = await reportsService.getRemittanceAudit(req.tenantId!, {
        dateFrom: query.dateFrom,
        dateTo: query.dateTo,
        page: query.page,
        limit: query.limit,
        courierName: query.courierName,
      });

      return res.status(200).json({
        success: true,
        data: {
          ...result,
        },
        pagination: result.pagination,
        meta: {
          correlationId: req.correlationId,
          timestamp: new Date().toISOString(),
        },
      });
    } catch (error) {
      return next(error);
    }
  }

  async exportRemittanceAuditCsv(req: Request, res: Response, next: NextFunction) {
    try {
      const query = RemittanceAuditQuerySchema.parse({ ...req.query, page: 1, limit: 5000 });
      const result = await reportsService.getRemittanceAudit(req.tenantId!, {
        dateFrom: query.dateFrom,
        dateTo: query.dateTo,
        page: 1,
        limit: 5000,
        courierName: query.courierName,
      });

      const headers = [
        "Consignment ID", "Tracking Code", "Courier Name", "Order ID",
        "COD To Collect (BDT)", "Delivery Charge (BDT)", "Expected Payout (BDT)",
        "Actual Remitted (BDT)", "Discrepancy (BDT)", "Remittance Status",
        "Consignment Status", "Order Status", "Created At (UTC)", "Audit Reason",
      ];
      const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
      const lines = [
        headers.join(","),
        ...result.discrepancies.map((d) =>
          [
            esc(d.consignmentId), esc(d.trackingCode), esc(d.courierName), esc(d.orderId),
            d.codToCollect, d.deliveryCharge, d.expectedPayout, d.remittedAmount, d.discrepancy,
            esc(d.remittanceStatus), esc(d.consignmentStatus), esc(d.orderStatus), esc(d.createdAt), esc(d.reason),
          ].join(",")
        ),
      ];

      const filename = `courier_remittance_audit_${query.dateFrom || "all"}_to_${query.dateTo || "all"}.csv`;
      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
      return res.status(200).send(lines.join("\n"));
    } catch (error) {
      return next(error);
    }
  }

  async getTotalReporting(req: Request, res: Response, next: NextFunction) {
    try {
      const query = TotalReportingQuerySchema.parse(req.query);
      const result = await reportsService.getTotalReporting(
        req.tenantId!,
        query.dateFrom,
        query.dateTo
      );

      return res.status(200).json({
        success: true,
        data: result,
        meta: {
          correlationId: req.correlationId,
          timestamp: new Date().toISOString(),
        },
      });
    } catch (error) {
      return next(error);
    }
  }

  async exportTotalReportingCsv(req: Request, res: Response, next: NextFunction) {
    try {
      const query = TotalReportingQuerySchema.parse(req.query);
      const result = await reportsService.getTotalReporting(
        req.tenantId!,
        query.dateFrom,
        query.dateTo
      );

      const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
      const lines = [
        "--- PROFIT & LOSS SUMMARY (BDT) ---",
        `"Metric","Amount (BDT)"`,
        `"Gross Sales Revenue",${result.pnl.grossRevenue}`,
        `"Total Coupon Discounts",${result.pnl.totalDiscounts}`,
        `"Net Sales Revenue",${result.pnl.netSalesRevenue}`,
        `"Total Cost of Goods Sold (COGS)",${result.pnl.totalCogs}`,
        `"Gross Profit",${result.pnl.grossProfit}`,
        `"Gross Margin (%)",${result.pnl.grossMarginPercent}%`,
        `"Courier Freight Paid",${result.pnl.courierFreightPaid}`,
        `"Customer Delivery Fee Collected",${result.pnl.customerDeliveryFeeCollected}`,
        `"Net Courier Freight Expense",${result.pnl.netFreightExpense}`,
        `"RTO Return Cost Leakage",${result.pnl.rtoCostLeakage}`,
        `"Net Profit",${result.pnl.netProfit}`,
        `"Net Profit Margin (%)",${result.pnl.netMarginPercent}%`,
        "",
        "--- FULFILLMENT & RTO PERFORMANCE ---",
        `"Total Orders",${result.fulfillment.totalOrders}`,
        `"Delivered Orders",${result.fulfillment.deliveredOrders}`,
        `"Delivery Success Rate (%)",${result.fulfillment.deliverySuccessRatePercent}%`,
        `"RTO Returned Orders",${result.fulfillment.rtoReturnedOrders}`,
        `"RTO Rate (%)",${result.fulfillment.rtoRatePercent}%`,
        `"In-Transit Orders",${result.fulfillment.inTransitOrders}`,
        `"Cancelled Orders",${result.fulfillment.cancelledOrders}`,
        "",
        "--- TOP SELLING PRODUCTS ---",
        `"Product Title","SKU","Units Sold","Total Revenue (BDT)","COGS (BDT)","Gross Profit (BDT)","Margin (%)"`,
        ...result.topProducts.map((p) =>
          [
            esc(p.productTitle),
            esc(p.sku),
            p.unitsSold,
            p.totalRevenue,
            p.totalCogs,
            p.grossProfit,
            `${p.marginPercent}%`,
          ].join(",")
        ),
        "",
        "--- CHANNEL PERFORMANCE ---",
        `"Channel","Total Orders","Gross Revenue (BDT)","Delivered Orders","RTO Orders","Success Rate (%)","RTO Rate (%)"`,
        ...result.channelPerformance.map((c) =>
          [
            esc(c.channel),
            c.totalOrders,
            c.grossRevenue,
            c.deliveredOrders,
            c.rtoReturnedOrders,
            `${c.deliverySuccessRatePercent}%`,
            `${c.rtoRatePercent}%`,
          ].join(",")
        ),
      ];

      const filename = `total_reporting_pnl_${query.dateFrom}_to_${query.dateTo}.csv`;
      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
      return res.status(200).send(lines.join("\n"));
    } catch (error) {
      return next(error);
    }
  }
}

export const reportsController = new ReportsController();

