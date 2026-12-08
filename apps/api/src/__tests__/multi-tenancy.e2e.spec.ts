import request from "supertest";
import { app } from "../app";
import { getDbPool } from "../database/connection";
import bcrypt from "bcryptjs";

describe("Phase 13: E2E Multi-Tenancy & SQL Server RLS Isolation", () => {
  let tokenTenantA: string;
  let tokenTenantB: string;
  let tenantAId: string;
  let tenantBId: string;
  let orderNumberTenantB: string;

  beforeAll(async () => {
    const pool = await getDbPool();

    // 1. Login as Tenant A Owner
    const loginA = await request(app)
      .post("/api/v1/auth/login")
      .send({
        email: "owner@demo.fcommerce.local",
        password: "Password123!",
      });

    tokenTenantA = loginA.body.data.accessToken;
    tenantAId = loginA.body.data.user.tenantId;

    // 2. Provision Tenant B in database
    const tBRes = await pool.request().query(`
      EXEC sp_set_session_context @key = N'BypassRLS', @value = 1;

      INSERT INTO dbo.Tenants (Name, Domain, SubscriptionTier, Phone, IsActive)
      OUTPUT inserted.Id
      VALUES ('Tenant B Isolation Test', 'tenant-b-test-${Date.now()}.local', 'STARTER', '+8801722223344', 1);

      EXEC sp_set_session_context @key = N'BypassRLS', @value = NULL;
    `);

    tenantBId = tBRes.recordset[0].Id;
    const emailB = `owner_${Date.now()}@tenant-b.local`;
    const passwordHash = await bcrypt.hash("Password123!", 10);

    await pool.request().query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = '${tenantBId}';

      INSERT INTO dbo.Users (TenantId, Email, PasswordHash, FullName, Role, IsActive)
      VALUES ('${tenantBId}', '${emailB}', '${passwordHash}', 'Tenant B Owner', 'OWNER', 1);
    `);

    // 3. Login as Tenant B Owner
    const loginB = await request(app)
      .post("/api/v1/auth/login")
      .send({
        email: emailB,
        password: "Password123!",
      });

    tokenTenantB = loginB.body.data.accessToken;

    // 4. Insert an order specifically under Tenant B
    orderNumberTenantB = `ORD-TENANT-B-${Date.now()}`;
    await pool.request().query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = '${tenantBId}';

      INSERT INTO dbo.Orders (
        TenantId, OrderNumber, CustomerName, CustomerPhone, CustomerAddress,
        District, Thana, Subtotal, DeliveryFee, AdvancePaid, CodAmount,
        Status, RiskScore, VerificationType, Channel
      )
      VALUES (
        '${tenantBId}', '${orderNumberTenantB}', 'Tenant B Buyer', '+8801700000002', 'Gulshan, Dhaka',
        'Dhaka', 'Gulshan', 4500.00, 70.00, 500.00, 4070.00,
        'PENDING', 5, 'NONE', 'WEB'
      );
    `);
  });

  it("1. Tenant A cannot see Tenant B's orders via GET /orders", async () => {
    const res = await request(app)
      .get("/api/v1/orders")
      .set("Authorization", `Bearer ${tokenTenantA}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);

    const orders = res.body.data || [];
    const foundTenantBOrder = orders.find(
      (o: any) => (o.OrderNumber || o.orderNumber) === orderNumberTenantB
    );
    expect(foundTenantBOrder).toBeUndefined();
  });

  it("2. Tenant B sees only their own order", async () => {
    const res = await request(app)
      .get("/api/v1/orders")
      .set("Authorization", `Bearer ${tokenTenantB}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);

    const orders = res.body.data || [];
    expect(
      orders.some((o: any) => (o.OrderNumber || o.orderNumber) === orderNumberTenantB)
    ).toBe(true);
  });

  it("3. Direct SQL query without TenantId context returns 0 rows due to RLS filter", async () => {
    const pool = await getDbPool();
    // Explicitly reset SESSION_CONTEXT so TenantId is NULL
    const res = await pool.request().query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = NULL;
      EXEC sp_set_session_context @key = N'BypassRLS', @value = NULL;
      SELECT COUNT(*) AS Cnt FROM dbo.Orders WHERE OrderNumber = '${orderNumberTenantB}';
    `);

    expect(res.recordset[0].Cnt).toBe(0);
  });
});
