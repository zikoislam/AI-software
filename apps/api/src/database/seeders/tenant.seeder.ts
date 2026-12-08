/**
 * tenant.seeder.ts — Seeds Default Dev/CI Merchant & Owner User (idempotent)
 *
 * Configurable via env for CI reproducibility:
 * - SEED_TENANT_NAME (default: Demo Fashion House)
 * - SEED_TENANT_DOMAIN (default: demo.fcommerce.local)
 * - SEED_OWNER_EMAIL (default: owner@demo.fcommerce.local)
 * - SEED_OWNER_PASSWORD (default: Password123!)
 * - SEED_OWNER_NAME (default: Demo Merchant Owner)
 */

import bcrypt from "bcryptjs";
import sql from "mssql";
import { getDbPool } from "../connection";
import { logger } from "../../core/utils/logger";

export async function seedDevTenant() {
  const pool = await getDbPool();

  const tenantName = process.env.SEED_TENANT_NAME || "Demo Fashion House";
  const tenantDomain = process.env.SEED_TENANT_DOMAIN || "demo.fcommerce.local";
  const ownerEmail = (process.env.SEED_OWNER_EMAIL || "owner@demo.fcommerce.local").toLowerCase();
  const ownerPassword = process.env.SEED_OWNER_PASSWORD || "Password123!";
  const ownerName = process.env.SEED_OWNER_NAME || "Demo Merchant Owner";

  try {
    const tenantLookup = await pool
      .request()
      .input("Domain", sql.NVarChar(255), tenantDomain)
      .query("SELECT TOP 1 Id FROM dbo.Tenants WHERE Domain = @Domain");

    let tenantId: string;
    if (tenantLookup.recordset.length > 0) {
      tenantId = String(tenantLookup.recordset[0].Id);
      logger.info("Tenant already exists. Ensuring owner user exists.", { tenantId, tenantDomain });
    } else {
      const tenantRes = await pool
        .request()
        .input("Name", sql.NVarChar(255), tenantName)
        .input("Domain", sql.NVarChar(255), tenantDomain)
        .input("Tier", sql.NVarChar(50), "GROWTH")
        .input("Phone", sql.NVarChar(50), "+8801700000000")
        .query(`
          INSERT INTO dbo.Tenants (Name, Domain, SubscriptionTier, Phone, IsActive)
          OUTPUT inserted.Id
          VALUES (@Name, @Domain, @Tier, @Phone, 1);
        `);
      tenantId = String(tenantRes.recordset[0].Id);
      logger.info("Created tenant", { tenantId, tenantDomain });
    }

    const userLookup = await pool
      .request()
      .input("TenantId", sql.UniqueIdentifier, tenantId)
      .input("Email", sql.NVarChar(255), ownerEmail)
      .query("SELECT TOP 1 Id FROM dbo.Users WHERE TenantId = @TenantId AND Email = @Email");

    if (userLookup.recordset.length > 0) {
      logger.info("Owner user already exists. Skipping user creation.", { tenantId, ownerEmail });
      return { tenantId, tenantDomain, ownerEmail, created: false };
    }

    const passwordHash = await bcrypt.hash(ownerPassword, 10);
    const userReq = pool.request();
    userReq.input("TenantContext", sql.NVarChar(128), tenantId);
    userReq.input("TenantId", sql.UniqueIdentifier, tenantId);
    userReq.input("Email", sql.NVarChar(255), ownerEmail);
    userReq.input("PasswordHash", sql.NVarChar(255), passwordHash);
    userReq.input("FullName", sql.NVarChar(255), ownerName);
    userReq.input("Role", sql.NVarChar(50), "OWNER");

    await userReq.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantContext;

      INSERT INTO dbo.Users (TenantId, Email, PasswordHash, FullName, Role, IsActive)
      VALUES (@TenantId, @Email, @PasswordHash, @FullName, @Role, 1);
    `);

    logger.info("Seeded owner user", { tenantId, ownerEmail });
    return { tenantId, tenantDomain, ownerEmail, created: true };
  } catch (err: any) {
    logger.error("Error in tenant.seeder:", { error: err.message });
    throw err;
  }
}

if (require.main === module) {
  seedDevTenant()
    .then((result) => {
      logger.info("Tenant seeder finished successfully.", result || {});
      process.exit(0);
    })
    .catch(() => process.exit(1));
}
