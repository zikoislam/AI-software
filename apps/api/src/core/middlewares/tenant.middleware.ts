/**
 * tenant.middleware.ts — Tenant Context & Active Status Validation
 *
 * Attaches req.tenantId and verifies tenant IsActive = 1 in SQL Server.
 * Rejects suspended tenants with 403 TENANT_SUSPENDED.
 */

import { Request, Response, NextFunction } from "express";
import { ForbiddenError, AuthenticationError } from "../errors/app.error";
import { getDbPool } from "../../database/connection";

export const requireTenantContext = async (
  req: Request,
  _res: Response,
  next: NextFunction
) => {
  try {
    if (!req.user || !req.user.tenantId) {
      throw new AuthenticationError("Tenant context missing from authenticated session");
    }

    const tenantId = req.user.tenantId;
    req.tenantId = tenantId;

    // Verify tenant status in database
    const pool = await getDbPool();
    const queryResult = await pool
      .request()
      .input("TenantId", tenantId)
      .query("SELECT IsActive FROM dbo.Tenants WHERE Id = @TenantId");

    if (queryResult.recordset.length === 0) {
      throw new ForbiddenError("Tenant account not found", "TENANT_NOT_FOUND");
    }

    const isTenantActive = queryResult.recordset[0].IsActive;
    if (!isTenantActive) {
      throw new ForbiddenError(
        "Merchant account is currently suspended. Please contact platform administration.",
        "TENANT_SUSPENDED"
      );
    }

    next();
  } catch (error) {
    next(error);
  }
};

