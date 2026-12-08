/**
 * catalog.service.ts — Catalog & SKU Variant Domain Operations
 *
 * Implements:
 * - List products with variants & live inventory
 * - Cache-aside pattern via Redis
 * - Create/Update products + Qdrant sync trigger
 * - Create variants
 */

import { getDbPool } from "../../database/connection";
import { getRedisClient } from "../../core/config/redis";
import { NotFoundError, ConflictError } from "../../core/errors/app.error";
import { enqueueJob } from "../../core/utils/queue.service";
import { logger } from "../../core/utils/logger";

export class CatalogService {
  /**
   * List paginated products with variants
   */
  async listProducts(
    tenantId: string,
    page = 1,
    limit = 20,
    category?: string,
    search?: string,
    status?: string
  ) {
    const offset = (page - 1) * limit;
    const pool = await getDbPool();
    const req = pool.request();
    req.input("TenantContext", tenantId);
    req.input("TenantId", tenantId);
    req.input("Limit", limit);
    req.input("Offset", offset);

    let whereClause = "WHERE p.TenantId = @TenantId";
    if (status && status !== "ALL") {
      req.input("Status", status);
      whereClause += " AND p.Status = @Status";
    } else {
      whereClause += " AND (p.Status != 'ARCHIVED' OR p.Status IS NULL)";
    }

    if (category) {
      req.input("Category", category);
      whereClause += " AND p.Category = @Category";
    }
    if (search) {
      req.input("Search", `%${search}%`);
      whereClause += " AND (p.Title LIKE @Search OR p.Description LIKE @Search OR p.Brand LIKE @Search)";
    }

    // 1. Fetch total count
    const countRes = await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantContext;
      SELECT COUNT(*) AS total FROM dbo.Products p ${whereClause};
    `);
    const total = countRes.recordset[0]?.total || 0;

    // 2. Fetch products
    const productsRes = await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantContext;
      SELECT p.Id, p.Title, p.Description, p.Category, p.Brand, p.Tags, p.CostPrice, p.CompareAtPrice, p.Status, p.Images, p.IsPublished, p.CreatedAt, p.UpdatedAt
      FROM dbo.Products p
      ${whereClause}
      ORDER BY p.CreatedAt DESC
      OFFSET @Offset ROWS FETCH NEXT @Limit ROWS ONLY;
    `);

    const products = productsRes.recordset;

    // 3. Fetch variants for each product
    if (products.length > 0) {
      const productIds = products.map((p) => `'${p.Id}'`).join(",");
      const variantsRes = await pool.request().query(`
        EXEC sp_set_session_context @key = N'TenantId', @value = '${tenantId}';
        SELECT Id, ProductId, Sku, Title, Size, Color, Price, CostPrice, CompareAtPrice, StockQuantity, WeightKg, Barcode, Status
        FROM dbo.ProductVariants
        WHERE TenantId = '${tenantId}' AND ProductId IN (${productIds}) AND (Status != 'ARCHIVED' OR Status IS NULL);
      `);

      const variantsMap: Record<string, any[]> = {};
      for (const v of variantsRes.recordset) {
        if (!variantsMap[v.ProductId]) variantsMap[v.ProductId] = [];
        variantsMap[v.ProductId].push(v);
      }

      for (const p of products) {
        p.Images = p.Images ? JSON.parse(p.Images) : [];
        p.Variants = variantsMap[p.Id] || [];

        // Dynamic Calculations
        let totalStock = 0;
        let minPrice = Infinity;
        let maxPrice = 0;
        let totalCost = 0;
        let totalPrice = 0;

        for (const v of p.Variants) {
          totalStock += Number(v.StockQuantity || 0);
          const price = Number(v.Price || 0);
          const cost = Number(v.CostPrice || p.CostPrice || 0);
          if (price < minPrice) minPrice = price;
          if (price > maxPrice) maxPrice = price;
          totalPrice += price;
          totalCost += cost;
        }

        p.TotalStock = totalStock;
        p.MinPrice = minPrice === Infinity ? 0 : minPrice;
        p.MaxPrice = maxPrice;
        const avgPrice = p.Variants.length > 0 ? totalPrice / p.Variants.length : Number(p.CompareAtPrice || 0);
        const avgCost = p.Variants.length > 0 ? totalCost / p.Variants.length : Number(p.CostPrice || 0);
        p.ProfitMargin = avgPrice > 0 ? Math.round(((avgPrice - avgCost) / avgPrice) * 100) : 0;
      }
    }

    return {
      items: products,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * List paginated SKU variants joined with product metadata (SKU-level inventory view)
   * Returns normalized camelCase DTOs.
   */
  async listVariants(
    tenantId: string,
    page = 1,
    limit = 20,
    category?: string,
    search?: string,
    stockStatus: "ALL" | "HEALTHY" | "LOW_STOCK" | "OUT_OF_STOCK" = "ALL"
  ) {
    const offset = (page - 1) * limit;
    const pool = await getDbPool();
    const req = pool.request();
    req.input("TenantContext", tenantId);
    req.input("TenantId", tenantId);
    req.input("Limit", limit);
    req.input("Offset", offset);
    if (category) req.input("Category", category);
    if (search) req.input("Search", `%${search}%`);

    // baseClause = filters without stockStatus — used for overall health summary counts
    let baseClause = "WHERE v.TenantId = @TenantId";
    if (category) {
      baseClause += " AND p.Category = @Category";
    }
    if (search) {
      baseClause += " AND (v.Sku LIKE @Search OR v.Title LIKE @Search OR p.Title LIKE @Search)";
    }

    let whereClause = baseClause;
    if (stockStatus === "HEALTHY") whereClause += " AND v.StockQuantity >= 5";
    if (stockStatus === "LOW_STOCK") whereClause += " AND v.StockQuantity > 0 AND v.StockQuantity < 5";
    if (stockStatus === "OUT_OF_STOCK") whereClause += " AND v.StockQuantity <= 0";

    const countRes = await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantContext;
      SELECT COUNT(*) AS total
      FROM dbo.ProductVariants v
      INNER JOIN dbo.Products p ON p.Id = v.ProductId AND p.TenantId = v.TenantId
      ${whereClause};
    `);
    const total = countRes.recordset[0]?.total || 0;

    // Overall health counts (ignoring pagination, respecting filters except stockStatus)
    const summaryRes = await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantContext;
      SELECT
        COUNT(*) AS TotalSkus,
        SUM(CASE WHEN v.StockQuantity >= 5 THEN 1 ELSE 0 END) AS HealthyStock,
        SUM(CASE WHEN v.StockQuantity > 0 AND v.StockQuantity < 5 THEN 1 ELSE 0 END) AS LowStock,
        SUM(CASE WHEN v.StockQuantity <= 0 THEN 1 ELSE 0 END) AS OutOfStock
      FROM dbo.ProductVariants v
      INNER JOIN dbo.Products p ON p.Id = v.ProductId AND p.TenantId = v.TenantId
      ${baseClause};
    `);
    const summary = summaryRes.recordset[0] || {};

    const listRes = await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantContext;
      SELECT
        v.Id, v.ProductId, v.Sku, v.Title, v.Size, v.Color, v.Price, v.StockQuantity, v.WeightKg, v.Barcode,
        p.Title AS ProductTitle, p.Category
      FROM dbo.ProductVariants v
      INNER JOIN dbo.Products p ON p.Id = v.ProductId AND p.TenantId = v.TenantId
      ${whereClause}
      ORDER BY p.CreatedAt DESC, v.CreatedAt DESC
      OFFSET @Offset ROWS FETCH NEXT @Limit ROWS ONLY;
    `);

    // Distinct categories for filter dropdown
    const categoriesRes = await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantContext;
      SELECT DISTINCT p.Category
      FROM dbo.Products p
      WHERE p.TenantId = @TenantId AND p.Category IS NOT NULL
      ORDER BY p.Category ASC;
    `);

    return {
      items: (listRes.recordset || []).map((v: any) => ({
        id: v.Id,
        productId: v.ProductId,
        sku: v.Sku,
        title: v.Title,
        size: v.Size,
        color: v.Color,
        price: Number(v.Price),
        stockQuantity: Number(v.StockQuantity),
        weightKg: Number(v.WeightKg),
        barcode: v.Barcode,
        productTitle: v.ProductTitle,
        category: v.Category || "Uncategorized",
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 0,
      },
      summary: {
        totalSkus: Number(summary.TotalSkus || 0),
        healthyStock: Number(summary.HealthyStock || 0),
        lowStock: Number(summary.LowStock || 0),
        outOfStock: Number(summary.OutOfStock || 0),
      },
      categories: (categoriesRes.recordset || []).map((r: any) => r.Category).filter(Boolean),
    };
  }

  /**
   * Get single product with cached aside pattern
   */
  async getProductById(tenantId: string, productId: string) {
    const redis = getRedisClient();
    const cacheKey = `cache:catalog:${tenantId}:${productId}`;

    // 1. Check Redis cache
    try {
      const cached = await redis.get(cacheKey);
      if (cached) {
        return JSON.parse(cached);
      }
    } catch (err: any) {
      logger.warn(`Redis cache get failed: ${err.message}`);
    }

    // 2. Query SQL Server
    const pool = await getDbPool();
    const req = pool.request();
    req.input("TenantContext", tenantId);
    req.input("ProductId", productId);
    req.input("TenantId", tenantId);

    const productRes = await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantContext;
      SELECT p.Id, p.TenantId, p.Title, p.Description, p.Category, p.Images, p.IsPublished, p.CreatedAt, p.UpdatedAt
      FROM dbo.Products p
      WHERE p.Id = @ProductId AND p.TenantId = @TenantId;

      SELECT v.Id, v.ProductId, v.Sku, v.Title, v.Size, v.Color, v.Price, v.StockQuantity, v.WeightKg, v.Barcode
      FROM dbo.ProductVariants v
      WHERE v.ProductId = @ProductId AND v.TenantId = @TenantId;
    `);

    const recordsets: any = productRes.recordsets;
    if (!recordsets || !recordsets[0] || recordsets[0].length === 0) {
      throw new NotFoundError("Product not found", "PRODUCT_NOT_FOUND");
    }

    const product = recordsets[0][0];
    product.Images = product.Images ? JSON.parse(product.Images) : [];
    product.Variants = recordsets[1] || [];

    // 3. Cache product in Redis (TTL: 1 hour)
    try {
      await redis.set(cacheKey, JSON.stringify(product), "EX", 3600);
    } catch (err: any) {
      logger.warn(`Redis cache set failed: ${err.message}`);
    }

    return product;
  }

  /**
   * Create master product
   */
  async createProduct(tenantId: string, data: any) {
    const pool = await getDbPool();
    const req = pool.request();
    req.input("TenantContext", tenantId);
    req.input("TenantId", tenantId);
    req.input("Title", data.title);
    req.input("Description", data.description || null);
    req.input("Category", data.category || null);
    req.input("Images", data.images ? JSON.stringify(data.images) : null);
    req.input("IsPublished", data.isPublished !== undefined ? data.isPublished : true);

    const res = await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantContext;

      INSERT INTO dbo.Products (
        TenantId, Title, Description, Category, Brand, Tags, CostPrice, CompareAtPrice, Status, Images, IsPublished
      )
      OUTPUT inserted.Id, inserted.CreatedAt
      VALUES (
        @TenantId, @Title, @Description, @Category, @Brand, @Tags, @CostPrice, @CompareAtPrice, @Status, @Images, @IsPublished
      );
    `);

    const created = res.recordset[0];

    // Trigger Qdrant semantic sync
    await enqueueJob("qdrant-sync", "sync-product-embedding", {
      tenantId,
      productId: created.Id,
      title: data.title,
      description: data.description,
    });

    return {
      id: created.Id,
      ...data,
      createdAt: created.CreatedAt,
    };
  }

  /**
   * Helper: Generate EAN/Code-128 barcode number
   */
  generateBarcode(prefix = "880"): string {
    const timePart = Date.now().toString().slice(-7);
    const randPart = Math.floor(100 + Math.random() * 900);
    return `${prefix}${timePart}${randPart}`;
  }

  /**
   * Create master product + full variant matrix in a single atomic operation
   */
  async createProductWithMatrix(tenantId: string, data: any) {
    const pool = await getDbPool();
    const transaction = pool.transaction();
    await transaction.begin();

    try {
      const pReq = transaction.request();
      pReq.input("TenantContext", tenantId);
      pReq.input("TenantId", tenantId);
      pReq.input("Title", data.title);
      pReq.input("Description", data.description || null);
      pReq.input("Category", data.category || null);
      pReq.input("Brand", data.brand || null);
      pReq.input("Tags", Array.isArray(data.tags) ? data.tags.join(",") : data.tags || null);
      pReq.input("CostPrice", Number(data.costPrice) || 0);
      pReq.input("CompareAtPrice", Number(data.compareAtPrice) || 0);
      pReq.input("Status", data.status || "ACTIVE");
      pReq.input("Images", data.images ? JSON.stringify(data.images) : null);
      pReq.input("IsPublished", data.isPublished !== undefined ? (data.isPublished ? 1 : 0) : 1);

      const pRes = await pReq.query(`
        EXEC sp_set_session_context @key = N'TenantId', @value = @TenantContext;

        INSERT INTO dbo.Products (
          TenantId, Title, Description, Category, Brand, Tags,
          CostPrice, CompareAtPrice, Status, Images, IsPublished,
          CreatedAt, UpdatedAt
        )
        OUTPUT inserted.Id, inserted.CreatedAt
        VALUES (
          @TenantId, @Title, @Description, @Category, @Brand, @Tags,
          @CostPrice, @CompareAtPrice, @Status, @Images, @IsPublished,
          SYSUTCDATETIME(), SYSUTCDATETIME()
        );
      `);

      const productId = pRes.recordset[0].Id;
      const createdVariants: any[] = [];

      // Insert all variants
      const variants = Array.isArray(data.variants) && data.variants.length > 0
        ? data.variants
        : [
          {
            title: data.title,
            sku: `${data.title.substring(0, 10).replace(/[^a-zA-Z0-9]/g, '').toUpperCase()}-STD`,
            price: data.basePrice || data.compareAtPrice || 0,
            costPrice: data.costPrice || 0,
            compareAtPrice: data.compareAtPrice || 0,
            stockQuantity: 10,
            weightKg: 0.5,
            barcode: this.generateBarcode(),
          },
        ];

      const slugBase = (data.title || "SKU")
        .substring(0, 10)
        .replace(/[^a-zA-Z0-9]/g, "")
        .toUpperCase();

      for (let i = 0; i < variants.length; i++) {
        const v = variants[i];
        const vReq = transaction.request();
        const sku = v.sku || `${slugBase}-${(v.size || 'STD').toUpperCase()}-${(v.color || 'DEF').toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`;
        const barcode = v.barcode || this.generateBarcode();
        const vTitle = v.title || `${data.title} - ${v.size || ''} ${v.color || ''}`.trim();

        vReq.input("TenantContext", tenantId);
        vReq.input("TenantId", tenantId);
        vReq.input("ProductId", productId);
        vReq.input("Sku", sku);
        vReq.input("Title", vTitle);
        vReq.input("Size", v.size || null);
        vReq.input("Color", v.color || null);
        vReq.input("Price", Number(v.price) || 0);
        vReq.input("CostPrice", Number(v.costPrice ?? data.costPrice ?? 0));
        vReq.input("CompareAtPrice", Number(v.compareAtPrice ?? data.compareAtPrice ?? 0));
        vReq.input("StockQuantity", Number(v.stockQuantity) || 0);
        vReq.input("WeightKg", Number(v.weightKg) || 0.5);
        vReq.input("Barcode", barcode);
        vReq.input("Status", v.status || "ACTIVE");

        const vRes = await vReq.query(`
          EXEC sp_set_session_context @key = N'TenantId', @value = @TenantContext;

          INSERT INTO dbo.ProductVariants (
            TenantId, ProductId, Sku, Title, Size, Color, Price,
            CostPrice, CompareAtPrice, StockQuantity, WeightKg, Barcode, Status,
            CreatedAt, UpdatedAt
          )
          OUTPUT inserted.Id, inserted.Sku, inserted.Barcode, inserted.CreatedAt
          VALUES (
            @TenantId, @ProductId, @Sku, @Title, @Size, @Color, @Price,
            @CostPrice, @CompareAtPrice, @StockQuantity, @WeightKg, @Barcode, @Status,
            SYSUTCDATETIME(), SYSUTCDATETIME()
          );
        `);

        createdVariants.push({
          id: vRes.recordset[0].Id,
          sku,
          barcode,
          ...v,
        });
      }

      await transaction.commit();

      // Trigger Qdrant semantic sync
      try {
        await enqueueJob("qdrant-sync", "sync-product-embedding", {
          tenantId,
          productId,
          title: data.title,
          description: data.description,
        });
      } catch (err: any) {
        logger.warn("Qdrant sync enqueue failed on product matrix create", { error: err.message });
      }

      return {
        id: productId,
        ...data,
        variants: createdVariants,
      };
    } catch (err) {
      await transaction.rollback();
      throw err;
    }
  }

  /**
   * Delete / Archive Product
   */
  async deleteProduct(tenantId: string, productId: string) {
    const pool = await getDbPool();
    const req = pool.request();
    req.input("TenantContext", tenantId);
    req.input("TenantId", tenantId);
    req.input("ProductId", productId);

    await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantContext;

      UPDATE dbo.Products
      SET Status = N'ARCHIVED', IsPublished = 0, UpdatedAt = SYSUTCDATETIME()
      WHERE Id = @ProductId AND TenantId = @TenantId;

      UPDATE dbo.ProductVariants
      SET Status = N'ARCHIVED', UpdatedAt = SYSUTCDATETIME()
      WHERE ProductId = @ProductId AND TenantId = @TenantId;
    `);

    // Invalidate Redis cache
    try {
      const redis = getRedisClient();
      await redis.del(`cache:catalog:${tenantId}:${productId}`);
    } catch { }

    return { success: true, message: "Product archived successfully" };
  }

  /**
   * Update master product
   */
  async updateProduct(tenantId: string, productId: string, data: any) {
    const pool = await getDbPool();
    const req = pool.request();
    req.input("TenantContext", tenantId);
    req.input("TenantId", tenantId);
    req.input("ProductId", productId);

    let updates: string[] = ["UpdatedAt = SYSUTCDATETIME()"];
    if (data.title !== undefined) {
      req.input("Title", data.title);
      updates.push("Title = @Title");
    }
    if (data.description !== undefined) {
      req.input("Description", data.description);
      updates.push("Description = @Description");
    }
    if (data.category !== undefined) {
      req.input("Category", data.category);
      updates.push("Category = @Category");
    }
    if (data.images !== undefined) {
      req.input("Images", JSON.stringify(data.images));
      updates.push("Images = @Images");
    }
    if (data.isPublished !== undefined) {
      req.input("IsPublished", data.isPublished);
      updates.push("IsPublished = @IsPublished");
    }

    const res = await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantContext;

      UPDATE dbo.Products
      SET ${updates.join(", ")}
      OUTPUT inserted.Id
      WHERE Id = @ProductId AND TenantId = @TenantId;
    `);

    if (res.recordset.length === 0) {
      throw new NotFoundError("Product not found or not belonging to tenant", "PRODUCT_NOT_FOUND");
    }

    // Invalidate Redis cache
    const redis = getRedisClient();
    await redis.del(`cache:catalog:${tenantId}:${productId}`);

    // Trigger Qdrant sync
    await enqueueJob("qdrant-sync", "sync-product-embedding", {
      tenantId,
      productId,
      title: data.title,
      description: data.description,
    });

    return { id: productId, ...data };
  }

  /**
   * Add SKU variant to a product
   */
  async createVariant(tenantId: string, productId: string, data: any) {
    const pool = await getDbPool();
    const req = pool.request();
    req.input("TenantContext", tenantId);
    req.input("TenantId", tenantId);
    req.input("ProductId", productId);
    req.input("Sku", data.sku);
    req.input("Title", data.title);
    req.input("Size", data.size || null);
    req.input("Color", data.color || null);
    req.input("Price", data.price);
    req.input("StockQuantity", data.stockQuantity || 0);
    req.input("WeightKg", data.weightKg || 0.5);
    req.input("Barcode", data.barcode || null);

    try {
      const res = await req.query(`
        EXEC sp_set_session_context @key = N'TenantId', @value = @TenantContext;

        INSERT INTO dbo.ProductVariants (TenantId, ProductId, Sku, Title, Size, Color, Price, StockQuantity, WeightKg, Barcode)
        OUTPUT inserted.Id, inserted.CreatedAt
        VALUES (@TenantId, @ProductId, @Sku, @Title, @Size, @Color, @Price, @StockQuantity, @WeightKg, @Barcode);
      `);

      // Invalidate Product Cache
      const redis = getRedisClient();
      await redis.del(`cache:catalog:${tenantId}:${productId}`);

      return {
        id: res.recordset[0].Id,
        productId,
        ...data,
        createdAt: res.recordset[0].CreatedAt,
      };
    } catch (err: any) {
      if (err.message && err.message.includes("UQ_ProductVariants_Tenant_Sku")) {
        throw new ConflictError(`Variant SKU '${data.sku}' already exists for this tenant`, "DUPLICATE_SKU");
      }
      throw err;
    }
  }
}

export const catalogService = new CatalogService();
