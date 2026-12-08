import request from "supertest";
import { app } from "../app";
import { getDbPool } from "../database/connection";

describe("Phase 13: Concurrency Stress Test (Pessimistic Locking UPDLOCK)", () => {
  let token: string;
  let tenantId: string;
  let variantId: string;

  beforeAll(async () => {
    process.env.SKIP_RATE_LIMIT = "true";

    // 1. Authenticate as Merchant Owner
    const loginRes = await request(app)
      .post("/api/v1/auth/login")
      .send({
        email: "owner@demo.fcommerce.local",
        password: "Password123!",
      });

    token = loginRes.body.data.accessToken;
    tenantId = loginRes.body.data.user.tenantId;

    // 2. Create a fresh test Product and Variant with EXACTLY 10 units stock
    const prodRes = await request(app)
      .post("/api/v1/products")
      .set("Authorization", `Bearer ${token}`)
      .send({
        title: "Stress Test Flash Sale T-Shirt",
        description: "Concurrency 100-request benchmark item",
        category: "Clothing",
      });

    const productId = prodRes.body.data.id;

    const varRes = await request(app)
      .post(`/api/v1/products/${productId}/variants`)
      .set("Authorization", `Bearer ${token}`)
      .send({
        sku: `STRESS-SKU-${Date.now()}`,
        title: "Black - Large",
        price: 800,
        stockQuantity: 10,
      });

    variantId = varRes.body.data.id;
  });

  it("100 simultaneous checkouts on stock=10 results in exactly 10 successes and 90 conflicts", async () => {
    const totalRequests = 100;
    const promises: Promise<any>[] = [];

    for (let i = 0; i < totalRequests; i++) {
      const p = request(app)
        .post("/api/v1/orders")
        .set("Authorization", `Bearer ${token}`)
        .send({
          customerName: `Concurrent Buyer ${i}`,
          customerPhone: "+8801712345678",
          customerAddress: "Dhanmondi 27, Dhaka",
          district: "Dhaka",
          thana: "Dhanmondi",
          advancePaid: 0,
          channel: "WEB",
          items: [
            {
              variantId,
              quantity: 1,
              unitPrice: 800,
            },
          ],
        });

      promises.push(p);
    }

    const results = await Promise.all(promises);

    let successCount = 0;
    let conflictCount = 0;

    for (const res of results) {
      if (res.status === 201) {
        successCount++;
      } else if (res.status === 409) {
        conflictCount++;
      }
    }

    console.log(`[Concurrency Stress Test] 100 requests: Success = ${successCount}, Conflict (409) = ${conflictCount}`);

    expect(successCount).toBe(10);
    expect(conflictCount).toBe(90);

    // Verify Final Stock Quantity in SQL Server is exactly 0
    const pool = await getDbPool();
    const stockRes = await pool.request().query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = '${tenantId}';
      SELECT StockQuantity FROM dbo.ProductVariants WHERE Id = '${variantId}';
    `);

    const finalStock = stockRes.recordset[0].StockQuantity;
    expect(finalStock).toBe(0);
  });
});

