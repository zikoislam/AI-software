import request from "supertest";
import { app } from "../app";
import { getDbPool } from "../database/connection";

describe("Phase 13: POS Offline Buffer & Idempotency Replay Guard", () => {
  let token: string;
  let tenantId: string;
  let apiKey: string;
  let variantId: string;
  const initialStock = 15;

  beforeAll(async () => {
    // 1. Login as Merchant Owner
    const loginRes = await request(app)
      .post("/api/v1/auth/login")
      .send({
        email: "owner@demo.fcommerce.local",
        password: "Password123!",
      });

    token = loginRes.body.data.accessToken;
    tenantId = loginRes.body.data.user.tenantId;

    // 2. Generate a POS Key
    const keyRes = await request(app)
      .post("/api/v1/pos/keys")
      .set("Authorization", `Bearer ${token}`)
      .send({ label: "Idempotency Test POS" });

    apiKey = keyRes.body.data.apiKey;

    // 3. Create test Product & Variant with stock = 15
    const prodRes = await request(app)
      .post("/api/v1/products")
      .set("Authorization", `Bearer ${token}`)
      .send({
        title: "POS Idempotency Jacket",
        category: "Winter",
      });

    const productId = prodRes.body.data.id;

    const varRes = await request(app)
      .post(`/api/v1/products/${productId}/variants`)
      .set("Authorization", `Bearer ${token}`)
      .send({
        sku: `POS-IDEM-${Date.now()}`,
        title: "Size XL",
        price: 2500,
        stockQuantity: initialStock,
      });

    variantId = varRes.body.data.id;
  });

  it("Replaying the exact same x-idempotency-key 5 times returns identical response with 0 double deductions", async () => {
    const idempotencyKey = `e2e-idem-uuid-${Date.now()}`;
    const payload = {
      terminalId: "E2E-TERM-09",
      counterReceiptNumber: `REC-${Date.now()}`,
      subtotal: 5000,
      total: 5000,
      tenderType: "CASH",
      items: [{ variantId, quantity: 2, unitPrice: 2500 }],
    };

    let firstOrderId: string | null = null;

    // Execute 5 sequential requests with the exact same idempotency key
    for (let i = 0; i < 5; i++) {
      const res = await request(app)
        .post("/api/v1/pos/sync")
        .set("x-tenant-pos-key", apiKey)
        .set("x-client-version", "2.1.0")
        .set("x-idempotency-key", idempotencyKey)
        .send(payload);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.channel).toBe("POS_OFFLINE");
      expect(res.body.data.status).toBe("DELIVERED");

      if (i === 0) {
        firstOrderId = res.body.data.orderId;
      } else {
        // Must return identical cached orderId
        expect(res.body.data.orderId).toBe(firstOrderId);
      }
    }

    // Verify database stock: initial 15 minus 2 = 13 (NOT 15 - 10)
    const pool = await getDbPool();
    const stockRes = await pool.request().query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = '${tenantId}';
      SELECT StockQuantity FROM dbo.ProductVariants WHERE Id = '${variantId}';
    `);

    const finalStock = stockRes.recordset[0].StockQuantity;
    expect(finalStock).toBe(13);
  });
});

