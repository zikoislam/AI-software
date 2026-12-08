/**
 * connection.ts — MSSQL Tedious Connection Pool & Tenant Context Wrapper
 *
 * Implements:
 * 1. Tedious connection pool via 'mssql' package.
 * 2. sp_set_session_context injection for RLS tenant isolation.
 * 3. withTenantContext helper.
 *
 * Phase 1 — Database Connection Layer
 */

import sql from "mssql";
import { env } from "../core/config/env";
import { logger } from "../core/utils/logger";
import { withDeadlockRetry } from "../core/utils/deadlock-retry";

const sqlConfig: sql.config = {
  user: env.DATABASE_USER,
  password: env.DATABASE_SA_PASSWORD,
  database: env.DATABASE_NAME,
  server: env.DATABASE_HOST,
  port: env.DATABASE_PORT,
  pool: {
    max: 20,
    min: 2,
    idleTimeoutMillis: 30000,
  },
  options: {
    encrypt: false, // Set to true if using Azure/remote SSL
    trustServerCertificate: true, // For self-signed certs in dev/containers
    enableArithAbort: true,
  },
};

let pool: sql.ConnectionPool | null = null;

export async function getDbPool(): Promise<sql.ConnectionPool> {
  if (pool && pool.connected) {
    return pool;
  }

  try {
    pool = await new sql.ConnectionPool(sqlConfig).connect();
    logger.info("Connected to Microsoft SQL Server 2022 pool");
    return pool;
  } catch (err: any) {
    logger.error("Failed to connect to Microsoft SQL Server 2022", { error: err.message });
    throw err;
  }
}

export async function closeDbPool(): Promise<void> {
  if (!pool) return;
  try {
    await pool.close();
    logger.info("SQL Server connection pool closed");
  } catch (err: any) {
    logger.warn("Error while closing SQL Server pool", { error: err?.message });
  } finally {
    pool = null;
  }
}

/**
 * Executes a transactional callback within a specific Tenant context using sp_set_session_context.
 * Ensures strict Row-Level Security (RLS) isolation.
 */
export async function withTenantContext<T>(
  tenantId: string,
  callback: (transaction: sql.Transaction, request: sql.Request) => Promise<T>
): Promise<T> {
  return withDeadlockRetry(async () => {
    const dbPool = await getDbPool();
    const transaction = new sql.Transaction(dbPool);

    await transaction.begin();

    try {
      const request = new sql.Request(transaction);

      // Set SESSION_CONTEXT for RLS filter predicate (without @read_only = 1 so pool connections can be reused safely)
      request.input("TenantIdVal", sql.UniqueIdentifier, tenantId);
      await request.query(`
        EXEC sp_set_session_context @key = N'TenantId', @value = @TenantIdVal;
      `);

      const result = await callback(transaction, request);

      await transaction.commit();
      return result;
    } catch (error) {
      if (transaction) {
        try {
          await transaction.rollback();
        } catch (rollbackErr: any) {
          logger.warn("Transaction rollback encountered error:", { error: rollbackErr.message });
        }
      }
      throw error;
    }
  });
}

