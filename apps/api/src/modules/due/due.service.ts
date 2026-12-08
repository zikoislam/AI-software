/**
 * due.service.ts — Courier Receivables & Customer Due Manager Engine
 */

import sql from "mssql";
import { getDbPool } from "../../database/connection";
import { logger } from "../../core/utils/logger";
import { NotFoundError } from "../../core/errors/app.error";

function round2(n: number): number {
  return Number(Number(n || 0).toFixed(2));
}

export interface CourierReceivablesSummary {
  totalReceivable: number;
  totalConsignments: number;
  courierBreakdown: Array<{
    courierName: string;
    receivableAmount: number;
    consignmentsCount: number;
  }>;
  pendingConsignments: Array<{
    consignmentRowId: string;
    courierName: string;
    consignmentId: string | null;
    trackingCode: string | null;
    orderId: string;
    orderNumber: string;
    customerName: string;
    customerPhone: string;
    codToCollect: number;
    deliveryCharge: number;
    expectedPayout: number;
    remittedAmount: number;
    remittanceStatus: string;
    createdAt: string;
  }>;
}

export interface CustomerDueSummary {
  kpi: {
    totalDueAmount: number;
    totalCollectedAmount: number;
    activeDueCount: number;
    settledDueCount: number;
  };
  dues: Array<{
    id: string;
    orderId: string | null;
    orderNumber: string | null;
    customerName: string;
    customerPhone: string;
    totalBill: number;
    paidAmount: number;
    dueAmount: number;
    status: string;
    dueDate: string | null;
    notes: string | null;
    lastReminderSentAt: string | null;
    createdAt: string;
    payments: Array<{
      id: string;
      amount: number;
      paymentMethod: string;
      trxId: string | null;
      notes: string | null;
      paidAt: string;
    }>;
  }>;
}

export class DueService {
  /**
   * 1. Get Courier Receivables & pending remittance consignments
   */
  async getCourierReceivables(tenantId: string): Promise<CourierReceivablesSummary> {
    const pool = await getDbPool();
    const req = pool.request();
    req.input("TenantId", sql.UniqueIdentifier, tenantId);

    const result = await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantId;

      -- 1. Breakdown by Courier
      SELECT
        c.CourierName,
        COUNT(*) AS ConsignmentsCount,
        ISNULL(SUM(c.CodToCollect - c.DeliveryCharge), 0) AS ReceivableAmount
      FROM dbo.CourierConsignments c
      INNER JOIN dbo.Orders o ON c.OrderId = o.Id AND c.TenantId = o.TenantId
      WHERE c.TenantId = @TenantId
        AND (c.Status = 'DELIVERED' OR o.Status = 'DELIVERED')
        AND c.RemittanceStatus IN ('UNPAID', 'PARTIAL')
      GROUP BY c.CourierName;

      -- 2. Pending Consignments list
      SELECT TOP 200
        c.Id AS ConsignmentRowId,
        c.CourierName,
        c.ConsignmentId,
        c.TrackingCode,
        c.OrderId,
        o.OrderNumber,
        o.CustomerName,
        o.CustomerPhone,
        c.CodToCollect,
        c.DeliveryCharge,
        CAST((c.CodToCollect - c.DeliveryCharge) AS DECIMAL(18,2)) AS ExpectedPayout,
        c.RemittedAmount,
        c.RemittanceStatus,
        c.CreatedAt
      FROM dbo.CourierConsignments c
      INNER JOIN dbo.Orders o ON c.OrderId = o.Id AND c.TenantId = o.TenantId
      WHERE c.TenantId = @TenantId
        AND (c.Status = 'DELIVERED' OR o.Status = 'DELIVERED')
        AND c.RemittanceStatus IN ('UNPAID', 'PARTIAL')
      ORDER BY c.CreatedAt ASC;
    `);

    const sets = result.recordsets as any[];
    const breakdownRows = (sets[0] || []) as any[];
    const consignmentRows = (sets[1] || []) as any[];

    let totalReceivable = 0;
    let totalConsignments = 0;

    const courierBreakdown = breakdownRows.map((r: any) => {
      const amt = round2(r.ReceivableAmount);
      const cnt = Number(r.ConsignmentsCount || 0);
      totalReceivable += amt;
      totalConsignments += cnt;
      return {
        courierName: String(r.CourierName),
        receivableAmount: amt,
        consignmentsCount: cnt,
      };
    });

    const pendingConsignments = consignmentRows.map((r: any) => ({
      consignmentRowId: String(r.ConsignmentRowId),
      courierName: String(r.CourierName),
      consignmentId: r.ConsignmentId ? String(r.ConsignmentId) : null,
      trackingCode: r.TrackingCode ? String(r.TrackingCode) : null,
      orderId: String(r.OrderId),
      orderNumber: String(r.OrderNumber || "—"),
      customerName: String(r.CustomerName || "Anonymous"),
      customerPhone: String(r.CustomerPhone || ""),
      codToCollect: round2(r.CodToCollect),
      deliveryCharge: round2(r.DeliveryCharge),
      expectedPayout: round2(r.ExpectedPayout),
      remittedAmount: round2(r.RemittedAmount),
      remittanceStatus: String(r.RemittanceStatus),
      createdAt: new Date(r.CreatedAt).toISOString(),
    }));

    return {
      totalReceivable: round2(totalReceivable),
      totalConsignments,
      courierBreakdown,
      pendingConsignments,
    };
  }

  /**
   * 2. Settle Courier Consignments
   */
  async settleCourierConsignments(
    tenantId: string,
    payload: {
      courierName: "STEADFAST" | "PATHAO" | "REDX";
      consignmentIds: string[];
      batchReference?: string;
      settledAmount: number;
      settlementMethod: "BANK" | "BKASH" | "NAGAD" | "CASH";
      bankReference?: string;
      notes?: string;
    }
  ) {
    const pool = await getDbPool();
    const req = pool.request();

    req.input("TenantId", sql.UniqueIdentifier, tenantId);
    req.input("CourierName", sql.NVarChar(50), payload.courierName);
    req.input("BatchReference", sql.NVarChar(100), payload.batchReference || null);
    req.input("SettledAmount", sql.Decimal(18, 2), payload.settledAmount);
    req.input("SettlementMethod", sql.NVarChar(50), payload.settlementMethod);
    req.input("BankReference", sql.NVarChar(100), payload.bankReference || null);
    req.input("ConsignmentsSettled", sql.Int, payload.consignmentIds.length);
    req.input("Notes", sql.NVarChar(500), payload.notes || null);

    const recordId = (await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantId;

      INSERT INTO dbo.CourierSettlementRecords (
        TenantId, CourierName, BatchReference, SettledAmount, SettlementMethod, BankReference, ConsignmentsSettled, Notes
      )
      OUTPUT INSERTED.Id
      VALUES (
        @TenantId, @CourierName, @BatchReference, @SettledAmount, @SettlementMethod, @BankReference, @ConsignmentsSettled, @Notes
      );
    `)).recordset[0]?.Id;

    // Update consignments in batch
    for (const id of payload.consignmentIds) {
      const uReq = pool.request();
      uReq.input("TenantId", sql.UniqueIdentifier, tenantId);
      uReq.input("ConsignmentId", sql.UniqueIdentifier, id);
      uReq.input("RecordId", sql.UniqueIdentifier, recordId);

      await uReq.query(`
        EXEC sp_set_session_context @key = N'TenantId', @value = @TenantId;

        UPDATE dbo.CourierConsignments
        SET
          RemittanceStatus = 'SETTLED',
          RemittedAmount = (CodToCollect - DeliveryCharge),
          SettlementRecordId = @RecordId,
          SettledAt = SYSUTCDATETIME()
        WHERE TenantId = @TenantId AND Id = @ConsignmentId;
      `);
    }

    logger.info("Courier consignments settled", {
      tenantId,
      courierName: payload.courierName,
      consignmentsCount: payload.consignmentIds.length,
      settledAmount: payload.settledAmount,
      recordId,
    });

    return {
      success: true,
      settlementRecordId: recordId,
      consignmentsSettled: payload.consignmentIds.length,
    };
  }

  /**
   * 3. Get Customer Dues & Partial Payment Ledger
   */
  async getCustomerDues(tenantId: string, filterStatus?: string, search?: string): Promise<CustomerDueSummary> {
    const pool = await getDbPool();
    const req = pool.request();

    req.input("TenantId", sql.UniqueIdentifier, tenantId);
    req.input("StatusFilter", sql.NVarChar(20), filterStatus && filterStatus !== "ALL" ? filterStatus : null);
    req.input("Search", sql.NVarChar(100), search ? `%${search.trim()}%` : null);

    const result = await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantId;

      -- 1. KPI summary
      SELECT
        ISNULL(SUM(CASE WHEN Status IN ('DUE', 'PARTIALLY_PAID') THEN DueAmount ELSE 0 END), 0) AS TotalDueAmount,
        ISNULL(SUM(PaidAmount), 0) AS TotalCollectedAmount,
        COUNT(CASE WHEN Status IN ('DUE', 'PARTIALLY_PAID') THEN 1 END) AS ActiveDueCount,
        COUNT(CASE WHEN Status = 'SETTLED' THEN 1 END) AS SettledDueCount
      FROM dbo.CustomerDueEntries
      WHERE TenantId = @TenantId;

      -- 2. Dues list with order reference
      SELECT
        d.Id,
        d.OrderId,
        o.OrderNumber,
        d.CustomerName,
        d.CustomerPhone,
        d.TotalBill,
        d.PaidAmount,
        d.DueAmount,
        d.Status,
        d.DueDate,
        d.Notes,
        d.LastReminderSentAt,
        d.CreatedAt
      FROM dbo.CustomerDueEntries d
      LEFT JOIN dbo.Orders o ON d.OrderId = o.Id AND d.TenantId = o.TenantId
      WHERE d.TenantId = @TenantId
        AND (@StatusFilter IS NULL OR d.Status = @StatusFilter)
        AND (@Search IS NULL OR d.CustomerName LIKE @Search OR d.CustomerPhone LIKE @Search OR o.OrderNumber LIKE @Search)
      ORDER BY d.CreatedAt DESC;

      -- 3. Payments for dues
      SELECT
        p.Id,
        p.DueEntryId,
        p.Amount,
        p.PaymentMethod,
        p.TrxId,
        p.Notes,
        p.PaidAt
      FROM dbo.CustomerDuePayments p
      WHERE p.TenantId = @TenantId
      ORDER BY p.PaidAt DESC;
    `);

    const sets = result.recordsets as any[];
    const kpiRow = sets[0]?.[0] || {};
    const dueRows = sets[1] || [];
    const paymentRows = sets[2] || [];

    const paymentsByDueId = new Map<string, any[]>();
    for (const p of paymentRows) {
      const key = String(p.DueEntryId);
      if (!paymentsByDueId.has(key)) paymentsByDueId.set(key, []);
      paymentsByDueId.get(key)!.push({
        id: String(p.Id),
        amount: round2(p.Amount),
        paymentMethod: String(p.PaymentMethod),
        trxId: p.TrxId ? String(p.TrxId) : null,
        notes: p.Notes ? String(p.Notes) : null,
        paidAt: new Date(p.PaidAt).toISOString(),
      });
    }

    const dues = dueRows.map((r: any) => ({
      id: String(r.Id),
      orderId: r.OrderId ? String(r.OrderId) : null,
      orderNumber: r.OrderNumber ? String(r.OrderNumber) : null,
      customerName: String(r.CustomerName),
      customerPhone: String(r.CustomerPhone),
      totalBill: round2(r.TotalBill),
      paidAmount: round2(r.PaidAmount),
      dueAmount: round2(r.DueAmount),
      status: String(r.Status),
      dueDate: r.DueDate ? new Date(r.DueDate).toISOString() : null,
      notes: r.Notes ? String(r.Notes) : null,
      lastReminderSentAt: r.LastReminderSentAt ? new Date(r.LastReminderSentAt).toISOString() : null,
      createdAt: new Date(r.CreatedAt).toISOString(),
      payments: paymentsByDueId.get(String(r.Id)) || [],
    }));

    return {
      kpi: {
        totalDueAmount: round2(kpiRow.TotalDueAmount || 0),
        totalCollectedAmount: round2(kpiRow.TotalCollectedAmount || 0),
        activeDueCount: Number(kpiRow.ActiveDueCount || 0),
        settledDueCount: Number(kpiRow.SettledDueCount || 0),
      },
      dues,
    };
  }

  /**
   * 4. Create Customer Due Entry
   */
  async createCustomerDue(
    tenantId: string,
    payload: {
      orderId?: string;
      customerName: string;
      customerPhone: string;
      totalBill: number;
      paidAmount?: number;
      dueDate?: string;
      notes?: string;
    }
  ) {
    const pool = await getDbPool();
    const req = pool.request();

    const paid = payload.paidAmount || 0;
    const initialStatus = paid >= payload.totalBill ? "SETTLED" : paid > 0 ? "PARTIALLY_PAID" : "DUE";

    req.input("TenantId", sql.UniqueIdentifier, tenantId);
    req.input("OrderId", sql.UniqueIdentifier, payload.orderId || null);
    req.input("CustomerName", sql.NVarChar(255), payload.customerName.trim());
    req.input("CustomerPhone", sql.NVarChar(20), payload.customerPhone.trim());
    req.input("TotalBill", sql.Decimal(18, 2), payload.totalBill);
    req.input("PaidAmount", sql.Decimal(18, 2), paid);
    req.input("Status", sql.NVarChar(20), initialStatus);
    req.input("DueDate", sql.DateTimeOffset, payload.dueDate ? new Date(payload.dueDate).toISOString() : null);
    req.input("Notes", sql.NVarChar(500), payload.notes || null);

    const res = await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantId;

      INSERT INTO dbo.CustomerDueEntries (
        TenantId, OrderId, CustomerName, CustomerPhone, TotalBill, PaidAmount, Status, DueDate, Notes
      )
      OUTPUT INSERTED.Id, INSERTED.DueAmount
      VALUES (
        @TenantId, @OrderId, @CustomerName, @CustomerPhone, @TotalBill, @PaidAmount, @Status, @DueDate, @Notes
      );
    `);

    const inserted = res.recordset[0];

    logger.info("Customer due created", {
      tenantId,
      dueId: inserted.Id,
      customerPhone: payload.customerPhone,
      dueAmount: inserted.DueAmount,
    });

    return {
      id: inserted.Id,
      dueAmount: round2(inserted.DueAmount),
      status: initialStatus,
    };
  }

  /**
   * 5. Record Customer Payment towards Due
   */
  async recordCustomerPayment(
    tenantId: string,
    dueId: string,
    payload: {
      amount: number;
      paymentMethod: "BKASH" | "NAGAD" | "BANK" | "CASH" | "OTHER";
      trxId?: string;
      notes?: string;
    }
  ) {
    const pool = await getDbPool();
    const req = pool.request();

    req.input("TenantId", sql.UniqueIdentifier, tenantId);
    req.input("DueId", sql.UniqueIdentifier, dueId);

    // Verify due exists
    const dueCheck = await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantId;

      SELECT TotalBill, PaidAmount, OrderId
      FROM dbo.CustomerDueEntries
      WHERE TenantId = @TenantId AND Id = @DueId;
    `);

    if (!dueCheck.recordset[0]) {
      throw new NotFoundError("Customer due entry not found");
    }

    const { TotalBill, PaidAmount: currentPaid, OrderId: linkedOrderId } = dueCheck.recordset[0];
    const newPaid = round2(Number(currentPaid || 0) + payload.amount);
    const newStatus = newPaid >= TotalBill ? "SETTLED" : "PARTIALLY_PAID";

    const pReq = pool.request();
    pReq.input("TenantId", sql.UniqueIdentifier, tenantId);
    pReq.input("DueId", sql.UniqueIdentifier, dueId);
    pReq.input("Amount", sql.Decimal(18, 2), payload.amount);
    pReq.input("PaymentMethod", sql.NVarChar(50), payload.paymentMethod);
    pReq.input("TrxId", sql.NVarChar(100), payload.trxId || null);
    pReq.input("Notes", sql.NVarChar(255), payload.notes || null);
    pReq.input("NewPaid", sql.Decimal(18, 2), newPaid);
    pReq.input("NewStatus", sql.NVarChar(20), newStatus);

    await pReq.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantId;

      -- 1. Insert payment record
      INSERT INTO dbo.CustomerDuePayments (
        TenantId, DueEntryId, Amount, PaymentMethod, TrxId, Notes
      )
      VALUES (
        @TenantId, @DueId, @Amount, @PaymentMethod, @TrxId, @Notes
      );

      -- 2. Update due entry
      UPDATE dbo.CustomerDueEntries
      SET
        PaidAmount = @NewPaid,
        Status = @NewStatus,
        UpdatedAt = SYSUTCDATETIME()
      WHERE TenantId = @TenantId AND Id = @DueId;
    `);

    // If linked to an order, reflect payment
    if (linkedOrderId) {
      const oReq = pool.request();
      oReq.input("TenantId", sql.UniqueIdentifier, tenantId);
      oReq.input("OrderId", sql.UniqueIdentifier, linkedOrderId);
      oReq.input("Amount", sql.Decimal(18, 2), payload.amount);

      await oReq.query(`
        EXEC sp_set_session_context @key = N'TenantId', @value = @TenantId;

        UPDATE dbo.Orders
        SET AdvancePaid = AdvancePaid + @Amount
        WHERE TenantId = @TenantId AND Id = @OrderId;
      `);
    }

    logger.info("Customer due payment recorded", {
      tenantId,
      dueId,
      amount: payload.amount,
      newPaid,
      newStatus,
    });

    return {
      success: true,
      amountPaid: payload.amount,
      totalPaid: newPaid,
      remainingDue: round2(Math.max(0, TotalBill - newPaid)),
      status: newStatus,
    };
  }

  /**
   * 6. Send Due Reminder via WhatsApp or SMS
   */
  async sendDueReminder(tenantId: string, dueId: string, channel: "WHATSAPP" | "SMS" = "WHATSAPP") {
    const pool = await getDbPool();
    const req = pool.request();

    req.input("TenantId", sql.UniqueIdentifier, tenantId);
    req.input("DueId", sql.UniqueIdentifier, dueId);

    const res = await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantId;

      SELECT d.Id, d.CustomerName, d.CustomerPhone, d.DueAmount, d.TotalBill, o.OrderNumber
      FROM dbo.CustomerDueEntries d
      LEFT JOIN dbo.Orders o ON d.OrderId = o.Id AND d.TenantId = o.TenantId
      WHERE d.TenantId = @TenantId AND d.Id = @DueId;
    `);

    const due = res.recordset[0];
    if (!due) {
      throw new NotFoundError("Customer due entry not found");
    }

    const message = `আসসালামু আলাইকুম ${due.CustomerName}, আপনার অর্ডার #${due.OrderNumber || "বিল"}-এর ৳${round2(due.DueAmount)} টাকা বকেয়া রয়েছে। অনুগ্রহ করে আমাদের bKash/Nagad নম্বরে পরিশোধ করার অনুরোধ করা হচ্ছে। কোনো জিজ্ঞাসা থাকলে আমাদের ইনবক্সে জানান। ধন্যবাদ!`;

    const uReq = pool.request();
    uReq.input("TenantId", sql.UniqueIdentifier, tenantId);
    uReq.input("DueId", sql.UniqueIdentifier, dueId);

    await uReq.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantId;

      UPDATE dbo.CustomerDueEntries
      SET LastReminderSentAt = SYSUTCDATETIME()
      WHERE TenantId = @TenantId AND Id = @DueId;
    `);

    logger.info("Due reminder dispatched", {
      tenantId,
      dueId,
      customerPhone: due.CustomerPhone,
      channel,
    });

    return {
      success: true,
      channel,
      phone: due.CustomerPhone,
      message,
      sentAt: new Date().toISOString(),
    };
  }
}

export const dueService = new DueService();
