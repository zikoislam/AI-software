/**
 * payments.service.ts — MFS Transactions & Reconciliation Engine
 *
 * Implements:
 * 1. Autonomous matching: Phone + AdvancePaid + Status 'PENDING'
 * 2. Unambiguous single match -> Updates MfsTransactions.OrderId & Orders.Status to CONFIRMED
 * 3. Ambiguous match -> Stays UNMATCHED for manual CSR review
 * 4. Manual match endpoint
 */

import { getDbPool, withTenantContext } from "../../database/connection";
import { NotFoundError, ConflictError } from "../../core/errors/app.error";
import { logger } from "../../core/utils/logger";

export interface IngestedTransactionParams {
  tenantId: string;
  gateway: "BKASH" | "NAGAD";
  trxId: string;
  senderPhone: string;
  amount: number;
  feeDeducted?: number;
}

export class PaymentsService {
  /**
   * Records transaction and attempts autonomous reconciliation
   */
  async processInboundTransaction(params: IngestedTransactionParams) {
    const { tenantId, gateway, trxId, senderPhone, amount, feeDeducted = 0.0 } = params;
    const pool = await getDbPool();

    // 1. Check if transaction already exists (Idempotency)
    const existingRes = await pool.request().query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = '${tenantId}';
      SELECT Id, Status, OrderId FROM dbo.MfsTransactions 
      WHERE TenantId = '${tenantId}' AND Gateway = '${gateway}' AND TrxId = '${trxId}';
    `);

    if (existingRes.recordset.length > 0) {
      logger.info(`MFS Transaction ${trxId} already exists in DB. Skipping duplicate ingestion.`);
      return existingRes.recordset[0];
    }

    // 2. Insert into MfsTransactions as UNMATCHED
    const insertReq = pool.request();
    insertReq.input("TenantContext", tenantId);
    insertReq.input("TenantId", tenantId);
    insertReq.input("Gateway", gateway);
    insertReq.input("TrxId", trxId);
    insertReq.input("SenderPhone", senderPhone);
    insertReq.input("Amount", amount);
    insertReq.input("FeeDeducted", feeDeducted);

    const insertRes = await insertReq.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantContext;

      INSERT INTO dbo.MfsTransactions (TenantId, Gateway, TrxId, SenderPhone, Amount, FeeDeducted, Status)
      OUTPUT inserted.Id
      VALUES (@TenantId, @Gateway, @TrxId, @SenderPhone, @Amount, @FeeDeducted, 'UNMATCHED');
    `);

    const transactionId = insertRes.recordset[0].Id;

    // 3. Autonomous TrxID Matcher
    // Match logic: Orders WHERE CustomerPhone = senderPhone AND (AdvancePaid = amount OR (IsCodLocked = 1 AND AdvanceCourierChargeRequired <= amount)) AND Status = 'PENDING'
    const matchRes = await pool.request().query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = '${tenantId}';

      SELECT Id, OrderNumber, CodAmount, AdvancePaid, Status, IsCodLocked, AdvanceCourierChargeRequired
      FROM dbo.Orders
      WHERE TenantId = '${tenantId}'
        AND CustomerPhone = '${senderPhone}'
        AND (
          AdvancePaid = ${amount}
          OR (IsCodLocked = 1 AND AdvanceCourierChargeRequired <= ${amount} AND AdvanceCourierChargeRequired > 0)
        )
        AND Status = 'PENDING';
    `);

    const matches = matchRes.recordset;

    if (matches.length === 1) {
      // Exactly 1 unambiguous match! Auto-reconcile
      const matchedOrder = matches[0];

      await withTenantContext(tenantId, async (tx, req) => {
        // Bind transaction
        await req.query(`
          UPDATE dbo.MfsTransactions
          SET OrderId = '${matchedOrder.Id}', Status = 'MATCHED'
          WHERE Id = '${transactionId}' AND TenantId = '${tenantId}';

          -- Advance Order to CONFIRMED and Unlock COD if locked
          UPDATE dbo.Orders
          SET 
            Status = 'CONFIRMED',
            IsCodLocked = 0,
            AdvancePaymentStatus = 'PAID',
            AdvancePaid = AdvancePaid + ${amount},
            CodAmount = CASE WHEN (CodAmount - ${amount}) < 0 THEN 0 ELSE (CodAmount - ${amount}) END,
            UpdatedAt = SYSUTCDATETIME()
          WHERE Id = '${matchedOrder.Id}' AND TenantId = '${tenantId}';

          INSERT INTO dbo.AuditLogs (TenantId, Action, EntityType, EntityId, NewValue)
          VALUES (
            '${tenantId}',
            'MFS_AUTO_MATCHED',
            'Orders',
            '${matchedOrder.Id}',
            '${JSON.stringify({ trxId, gateway, amount, matchedStatus: "CONFIRMED", codUnlocked: !!matchedOrder.IsCodLocked })}'
          );
        `);
      });

      logger.info(
        `Autonomous MFS Match: TrxID ${trxId} (${amount} BDT) bound to Order ${matchedOrder.OrderNumber}. Advanced to CONFIRMED.`
      );

      return {
        transactionId,
        trxId,
        status: "MATCHED",
        orderId: matchedOrder.Id,
        orderNumber: matchedOrder.OrderNumber,
      };
    } else if (matches.length > 1) {
      logger.warn(
        `Ambiguous match for TrxID ${trxId}: Found ${matches.length} pending orders with phone ${senderPhone} and amount ${amount}. Left as UNMATCHED.`
      );
    } else {
      logger.info(`No matching pending order found for TrxID ${trxId} (${senderPhone}, ${amount} BDT). Left as UNMATCHED.`);
    }

    return {
      transactionId,
      trxId,
      status: "UNMATCHED",
      orderId: null,
    };
  }

  /**
   * Manually bind an UNMATCHED transaction to an order
   */
  async manualMatch(tenantId: string, transactionId: string, orderId: string, userId?: string) {
    const pool = await getDbPool();

    // Verify transaction
    const txRes = await pool.request().query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = '${tenantId}';
      SELECT Id, TrxId, Amount, Status, OrderId FROM dbo.MfsTransactions 
      WHERE Id = '${transactionId}' AND TenantId = '${tenantId}';
    `);

    if (txRes.recordset.length === 0) {
      throw new NotFoundError("MFS transaction not found", "TRANSACTION_NOT_FOUND");
    }

    const txRecord = txRes.recordset[0];
    if (txRecord.Status === "MATCHED" && txRecord.OrderId) {
      throw new ConflictError("Transaction is already matched to another order", "TRANSACTION_ALREADY_MATCHED");
    }

    // Verify order
    const orderRes = await pool.request().query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = '${tenantId}';
      SELECT Id, OrderNumber, CodAmount, Status FROM dbo.Orders 
      WHERE Id = '${orderId}' AND TenantId = '${tenantId}';
    `);

    if (orderRes.recordset.length === 0) {
      throw new NotFoundError("Order not found", "ORDER_NOT_FOUND");
    }

    const order = orderRes.recordset[0];

    // Execute Manual Binding
    await withTenantContext(tenantId, async (tx, req) => {
      await req.query(`
        UPDATE dbo.MfsTransactions
        SET OrderId = '${orderId}', Status = 'MATCHED'
        WHERE Id = '${transactionId}' AND TenantId = '${tenantId}';

        -- If order was PENDING, advance to CONFIRMED
        UPDATE dbo.Orders
        SET Status = CASE WHEN Status = 'PENDING' THEN 'CONFIRMED' ELSE Status END,
            UpdatedAt = SYSUTCDATETIME()
        WHERE Id = '${orderId}' AND TenantId = '${tenantId}';

        INSERT INTO dbo.AuditLogs (TenantId, UserId, Action, EntityType, EntityId, NewValue)
        VALUES (
          '${tenantId}',
          ${userId ? `'${userId}'` : "NULL"},
          'MFS_MANUAL_MATCHED',
          'Orders',
          '${orderId}',
          '${JSON.stringify({ transactionId, trxId: txRecord.TrxId, amount: txRecord.Amount })}'
        );
      `);
    });

    logger.info(`Manually bound MFS transaction ${txRecord.TrxId} to Order ${order.OrderNumber}`);

    return {
      transactionId,
      orderId,
      orderNumber: order.OrderNumber,
      status: "MATCHED",
    };
  }

  /**
   * List MFS transactions with status and gateway filtering
   */
  async listTransactions(tenantId: string, page = 1, limit = 20, status?: string, gateway?: string, trxId?: string, senderPhone?: string, search?: string) {
    const offset = (page - 1) * limit;
    const pool = await getDbPool();
    const req = pool.request();
    req.input("TenantContext", tenantId);
    req.input("TenantId", tenantId);
    req.input("Limit", limit);
    req.input("Offset", offset);

    let whereClause = "WHERE m.TenantId = @TenantId";
    if (status) {
      req.input("Status", status.toUpperCase());
      whereClause += " AND m.Status = @Status";
    }
    if (gateway) {
      req.input("Gateway", gateway.toUpperCase());
      whereClause += " AND m.Gateway = @Gateway";
    }
    if (trxId) {
      req.input("TrxId", `%${trxId}%`);
      whereClause += " AND m.TrxId LIKE @TrxId";
    }
    if (senderPhone) {
      req.input("SenderPhone", `%${senderPhone}%`);
      whereClause += " AND m.SenderPhone LIKE @SenderPhone";
    }
    if (search) {
      req.input("Search", `%${search}%`);
      whereClause += " AND (m.TrxId LIKE @Search OR m.SenderPhone LIKE @Search OR o.OrderNumber LIKE @Search)";
    }

    const countRes = await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantContext;
      SELECT COUNT(*) AS total
      FROM dbo.MfsTransactions m
      LEFT JOIN dbo.Orders o ON o.Id = m.OrderId AND o.TenantId = m.TenantId
      ${whereClause};
    `);
    const total = countRes.recordset[0]?.total || 0;

    const listRes = await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantContext;

      SELECT 
        m.Id, m.Gateway, m.TrxId, m.SenderPhone, m.Amount, m.FeeDeducted, m.Status, m.CreatedAt, m.OrderId,
        o.OrderNumber, o.CustomerName
      FROM dbo.MfsTransactions m
      LEFT JOIN dbo.Orders o ON o.Id = m.OrderId AND o.TenantId = m.TenantId
      ${whereClause}
      ORDER BY m.CreatedAt DESC
      OFFSET @Offset ROWS FETCH NEXT @Limit ROWS ONLY;
    `);

    // Normalize DB rows to camelCase DTOs for a stable API contract
    const items = (listRes.recordset || []).map((m: any) => ({
      id: m.Id,
      gateway: m.Gateway,
      trxId: m.TrxId,
      senderPhone: m.SenderPhone,
      amount: Number(m.Amount),
      feeDeducted: Number(m.FeeDeducted),
      status: m.Status,
      orderId: m.OrderId,
      orderNumber: m.OrderNumber,
      customerName: m.CustomerName,
      createdAt: m.CreatedAt,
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
}

export const paymentsService = new PaymentsService();

