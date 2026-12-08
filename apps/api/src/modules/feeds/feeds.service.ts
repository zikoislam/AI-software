import crypto from "crypto";
import { getDbPool } from "../../database/connection";
import { NotFoundError, AuthenticationError } from "../../core/errors/app.error";
import { logger } from "../../core/utils/logger";
import { FeedQueryInput, SaveFeedSettingsInput } from "./feeds.schema";

export interface FeedSettingsResult {
  storeName: string;
  storeWebsiteUrl?: string | null;
  defaultBrand: string;
  feedToken: string;
  urls: {
    facebookFeedUrl: string;
    facebookInStockOnlyUrl: string;
    googleFeedUrl: string;
    googleInStockOnlyUrl: string;
  };
  websiteBaseUrl: string;
}

export class FeedService {
  /**
   * Escape XML special characters
   */
  private escapeXml(unsafe?: string | null): string {
    if (!unsafe) return "";
    return unsafe
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&apos;");
  }

  /**
   * Sanitize text for CDATA inclusion
   */
  private cleanCData(text?: string | null): string {
    if (!text) return "";
    return text.replace(/\]\]>/g, "]]&gt;");
  }

  /**
   * Get or initialize Feed Settings & public URLs
   */
  async getFeedSettings(tenantId: string, hostHeader?: string): Promise<FeedSettingsResult> {
    const pool = await getDbPool();
    const req = pool.request();
    req.input("TenantContext", tenantId);
    req.input("TenantId", tenantId);

    const res = await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantContext;

      SELECT 
        s.StoreWebsiteUrl, s.FeedToken, s.DefaultBrand,
        t.Name AS StoreName, t.Domain AS TenantDomain
      FROM dbo.MerchantTrackingSettings s
      JOIN dbo.Tenants t ON s.TenantId = t.Id
      WHERE s.TenantId = @TenantId;
    `);

    let settings = res.recordset[0];

    // If no tracking settings exist, create with a secure token
    if (!settings || !settings.FeedToken) {
      const generatedToken = crypto.randomBytes(16).toString("hex");
      const upsertReq = pool.request();
      upsertReq.input("TenantContext", tenantId);
      upsertReq.input("TenantId", tenantId);
      upsertReq.input("Token", generatedToken);

      await upsertReq.query(`
        EXEC sp_set_session_context @key = N'TenantId', @value = @TenantContext;

        IF EXISTS (SELECT 1 FROM dbo.MerchantTrackingSettings WHERE TenantId = @TenantId)
        BEGIN
          UPDATE dbo.MerchantTrackingSettings
          SET FeedToken = COALESCE(FeedToken, @Token), UpdatedAt = SYSUTCDATETIME()
          WHERE TenantId = @TenantId;
        END
        ELSE
        BEGIN
          INSERT INTO dbo.MerchantTrackingSettings (TenantId, FeedToken, CreatedAt, UpdatedAt)
          VALUES (@TenantId, @Token, SYSUTCDATETIME(), SYSUTCDATETIME());
        END
      `);

      return this.getFeedSettings(tenantId, hostHeader);
    }

    const host = hostHeader || "http://localhost:5000";
    const protocol = host.startsWith("http") ? "" : "https://";
    const origin = `${protocol}${host}`;

    const baseUrl = settings.StoreWebsiteUrl || (settings.TenantDomain ? `https://${settings.TenantDomain}` : origin);

    return {
      storeName: settings.StoreName,
      storeWebsiteUrl: settings.StoreWebsiteUrl,
      defaultBrand: settings.DefaultBrand || settings.StoreName,
      feedToken: settings.FeedToken,
      urls: {
        facebookFeedUrl: `${origin}/api/v1/feeds/${tenantId}/facebook.xml?token=${settings.FeedToken}`,
        facebookInStockOnlyUrl: `${origin}/api/v1/feeds/${tenantId}/facebook.xml?token=${settings.FeedToken}&excludeOutOfStock=1`,
        googleFeedUrl: `${origin}/api/v1/feeds/${tenantId}/google.xml?token=${settings.FeedToken}`,
        googleInStockOnlyUrl: `${origin}/api/v1/feeds/${tenantId}/google.xml?token=${settings.FeedToken}&excludeOutOfStock=1`,
      },
      websiteBaseUrl: baseUrl,
    };
  }

  /**
   * Save Feed Settings (domain & brand)
   */
  async saveFeedSettings(tenantId: string, input: SaveFeedSettingsInput) {
    const pool = await getDbPool();
    const req = pool.request();
    req.input("TenantContext", tenantId);
    req.input("TenantId", tenantId);
    req.input("StoreWebsiteUrl", input.storeWebsiteUrl || null);
    req.input("DefaultBrand", input.defaultBrand || null);
    req.input("NewToken", input.regenerateToken ? crypto.randomBytes(16).toString("hex") : null);

    await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantContext;

      IF EXISTS (SELECT 1 FROM dbo.MerchantTrackingSettings WHERE TenantId = @TenantId)
      BEGIN
        UPDATE dbo.MerchantTrackingSettings
        SET 
          StoreWebsiteUrl = COALESCE(@StoreWebsiteUrl, StoreWebsiteUrl),
          DefaultBrand = COALESCE(@DefaultBrand, DefaultBrand),
          FeedToken = CASE WHEN @NewToken IS NOT NULL THEN @NewToken ELSE FeedToken END,
          UpdatedAt = SYSUTCDATETIME()
        WHERE TenantId = @TenantId;
      END
      ELSE
      BEGIN
        INSERT INTO dbo.MerchantTrackingSettings (
          TenantId, StoreWebsiteUrl, DefaultBrand, FeedToken, CreatedAt, UpdatedAt
        )
        VALUES (
          @TenantId, @StoreWebsiteUrl, @DefaultBrand,
          COALESCE(@NewToken, CONVERT(NVARCHAR(32), NEWID())),
          SYSUTCDATETIME(), SYSUTCDATETIME()
        );
      END
    `);

    return this.getFeedSettings(tenantId);
  }

  /**
   * Validate Feed Access Token for Public Polling
   */
  async validateFeedAccess(tenantId: string, token?: string) {
    const pool = await getDbPool();
    const req = pool.request();
    req.input("TenantId", tenantId);

    const res = await req.query(`
      EXEC sp_set_session_context @key = N'BypassRLS', @value = 1;

      SELECT 
        s.FeedToken, s.StoreWebsiteUrl, s.DefaultBrand,
        t.Name AS StoreName, t.IsActive
      FROM dbo.MerchantTrackingSettings s
      JOIN dbo.Tenants t ON s.TenantId = t.Id
      WHERE s.TenantId = @TenantId;

      EXEC sp_set_session_context @key = N'BypassRLS', @value = NULL;
    `);

    const tenant = res.recordset[0];
    if (!tenant || !tenant.IsActive) {
      throw new NotFoundError("Store catalog not found or inactive", "STORE_NOT_FOUND");
    }

    if (tenant.FeedToken && token && tenant.FeedToken !== token) {
      throw new AuthenticationError("Invalid feed token", "INVALID_FEED_TOKEN");
    }

    return tenant;
  }

  /**
   * Fetch Catalog Items (Products + Variants)
   */
  private async getCatalogItems(tenantId: string, options: FeedQueryInput) {
    const pool = await getDbPool();
    const req = pool.request();
    req.input("TenantId", tenantId);
    req.input("Limit", options.limit || 1000);
    req.input("Category", options.category ? `%${options.category}%` : null);

    let whereClause = `WHERE p.TenantId = @TenantId AND p.IsPublished = 1`;
    if (options.excludeOutOfStock) {
      whereClause += ` AND v.StockQuantity > 0`;
    }
    if (options.category) {
      whereClause += ` AND p.Category LIKE @Category`;
    }

    const res = await req.query(`
      EXEC sp_set_session_context @key = N'BypassRLS', @value = 1;

      SELECT TOP (@Limit)
        p.Id AS ProductId,
        p.Title AS ProductTitle,
        p.Description AS ProductDescription,
        p.Category,
        p.Images,
        p.Brand AS ProductBrand,
        p.Tags,
        v.Id AS VariantId,
        v.Sku,
        v.Title AS VariantTitle,
        v.Size,
        v.Color,
        v.Price,
        v.CompareAtPrice,
        v.CostPrice,
        v.StockQuantity,
        v.Barcode,
        v.WeightKg
      FROM dbo.Products p
      JOIN dbo.ProductVariants v ON p.Id = v.ProductId
      ${whereClause}
      ORDER BY p.CreatedAt DESC, v.Sku ASC;

      EXEC sp_set_session_context @key = N'BypassRLS', @value = NULL;
    `);

    return res.recordset || [];
  }

  /**
   * Generate Meta DPA XML (Facebook Catalog Feed)
   */
  async generateFacebookXml(tenantId: string, options: FeedQueryInput, originUrl: string): Promise<string> {
    const meta = await this.validateFeedAccess(tenantId, options.token);
    const items = await this.getCatalogItems(tenantId, options);

    const storeUrl = meta.StoreWebsiteUrl || originUrl;
    const storeName = meta.StoreName || "F-Commerce Store";
    const defaultBrand = meta.DefaultBrand || storeName;

    const itemsXml = items
      .map((item: any) => {
        let imageUrl = "";
        try {
          if (item.Images) {
            const parsed = JSON.parse(item.Images);
            if (Array.isArray(parsed) && parsed.length > 0) {
              imageUrl = parsed[0];
            } else if (typeof parsed === "string") {
              imageUrl = parsed;
            }
          }
        } catch {
          imageUrl = item.Images || "";
        }
        if (!imageUrl) {
          imageUrl = `${storeUrl}/placeholder-product.png`;
        }

        const price = parseFloat(item.Price) || 0;
        const compareAt = item.CompareAtPrice ? parseFloat(item.CompareAtPrice) : null;
        const costPrice = item.CostPrice ? parseFloat(item.CostPrice) : null;
        const isSale = compareAt !== null && compareAt > price;

        const isStock = item.StockQuantity > 0;
        const availability = isStock ? "in stock" : "out of stock";

        // Margin tier calculation
        let marginTier = "Standard";
        if (costPrice && costPrice > 0 && price > costPrice) {
          const marginPercent = ((price - costPrice) / price) * 100;
          if (marginPercent >= 35) marginTier = "High_Margin";
          else if (marginPercent >= 20) marginTier = "Medium_Margin";
          else marginTier = "Low_Margin";
        }

        const productLink = `${storeUrl}/products/${item.ProductId}?variant=${encodeURIComponent(item.Sku)}&utm_source=meta&utm_medium=cpc&utm_campaign=dpa_feed`;
        const variantTitle = `${item.ProductTitle}${item.Size ? ` - ${item.Size}` : ""}${item.Color ? ` / ${item.Color}` : ""}`;
        const brand = item.ProductBrand || defaultBrand;

        return `    <item>
      <g:id>${this.escapeXml(item.Sku || item.VariantId)}</g:id>
      <g:item_group_id>${this.escapeXml(item.ProductId)}</g:item_group_id>
      <g:title><![CDATA[${this.cleanCData(variantTitle)}]]></g:title>
      <g:description><![CDATA[${this.cleanCData(item.ProductDescription || variantTitle)}]]></g:description>
      <g:link>${this.escapeXml(productLink)}</g:link>
      <g:image_link>${this.escapeXml(imageUrl)}</g:image_link>
      <g:brand><![CDATA[${this.cleanCData(brand)}]]></g:brand>
      <g:condition>new</g:condition>
      <g:availability>${availability}</g:availability>
      <g:price>${isSale ? compareAt!.toFixed(2) : price.toFixed(2)} BDT</g:price>
      ${isSale ? `<g:sale_price>${price.toFixed(2)} BDT</g:sale_price>` : ""}
      ${item.Size ? `<g:size>${this.escapeXml(item.Size)}</g:size>` : ""}
      ${item.Color ? `<g:color>${this.escapeXml(item.Color)}</g:color>` : ""}
      ${item.Barcode ? `<g:gtin>${this.escapeXml(item.Barcode)}</g:gtin>` : ""}
      <g:google_product_category>Apparel &amp; Accessories &gt; Clothing</g:google_product_category>
      <g:custom_label_0>${isStock ? "In_Stock" : "Out_Of_Stock"}</g:custom_label_0>
      <g:custom_label_1>${marginTier}</g:custom_label_1>
      ${item.Category ? `<g:product_type><![CDATA[${this.cleanCData(item.Category)}]]></g:product_type>` : ""}
    </item>`;
      })
      .join("\n");

    return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
  <channel>
    <title><![CDATA[${this.cleanCData(storeName)} - Meta DPA Catalog Feed]]></title>
    <link>${this.escapeXml(storeUrl)}</link>
    <description><![CDATA[Real-time dynamic product catalog feed for Facebook and Instagram DPA ads.]]></description>
${itemsXml}
  </channel>
</rss>`.trim();
  }

  /**
   * Generate Google Merchant Center XML Feed
   */
  async generateGoogleXml(tenantId: string, options: FeedQueryInput, originUrl: string): Promise<string> {
    const meta = await this.validateFeedAccess(tenantId, options.token);
    const items = await this.getCatalogItems(tenantId, options);

    const storeUrl = meta.StoreWebsiteUrl || originUrl;
    const storeName = meta.StoreName || "F-Commerce Store";
    const defaultBrand = meta.DefaultBrand || storeName;

    const itemsXml = items
      .map((item: any) => {
        let imageUrl = "";
        try {
          if (item.Images) {
            const parsed = JSON.parse(item.Images);
            if (Array.isArray(parsed) && parsed.length > 0) {
              imageUrl = parsed[0];
            } else if (typeof parsed === "string") {
              imageUrl = parsed;
            }
          }
        } catch {
          imageUrl = item.Images || "";
        }
        if (!imageUrl) {
          imageUrl = `${storeUrl}/placeholder-product.png`;
        }

        const price = parseFloat(item.Price) || 0;
        const compareAt = item.CompareAtPrice ? parseFloat(item.CompareAtPrice) : null;
        const isSale = compareAt !== null && compareAt > price;

        const isStock = item.StockQuantity > 0;
        const availability = isStock ? "in stock" : "out of stock";

        const productLink = `${storeUrl}/products/${item.ProductId}?variant=${encodeURIComponent(item.Sku)}&utm_source=google&utm_medium=shopping`;
        const variantTitle = `${item.ProductTitle}${item.Size ? ` - ${item.Size}` : ""}${item.Color ? ` / ${item.Color}` : ""}`;
        const brand = item.ProductBrand || defaultBrand;

        return `    <item>
      <g:id>${this.escapeXml(item.Sku || item.VariantId)}</g:id>
      <g:item_group_id>${this.escapeXml(item.ProductId)}</g:item_group_id>
      <g:title><![CDATA[${this.cleanCData(variantTitle)}]]></g:title>
      <g:description><![CDATA[${this.cleanCData(item.ProductDescription || variantTitle)}]]></g:description>
      <g:link>${this.escapeXml(productLink)}</g:link>
      <g:image_link>${this.escapeXml(imageUrl)}</g:image_link>
      <g:brand><![CDATA[${this.cleanCData(brand)}]]></g:brand>
      <g:condition>new</g:condition>
      <g:availability>${availability}</g:availability>
      <g:price>${isSale ? compareAt!.toFixed(2) : price.toFixed(2)} BDT</g:price>
      ${isSale ? `<g:sale_price>${price.toFixed(2)} BDT</g:sale_price>` : ""}
      ${item.Size ? `<g:size>${this.escapeXml(item.Size)}</g:size>` : ""}
      ${item.Color ? `<g:color>${this.escapeXml(item.Color)}</g:color>` : ""}
      ${item.Barcode ? `<g:gtin>${this.escapeXml(item.Barcode)}</g:gtin>` : `<g:identifier_exists>no</g:identifier_exists>`}
      <g:shipping>
        <g:country>BD</g:country>
        <g:service>Standard Home Delivery</g:service>
        <g:price>70.00 BDT</g:price>
      </g:shipping>
    </item>`;
      })
      .join("\n");

    return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
  <channel>
    <title><![CDATA[${this.cleanCData(storeName)} - Google Merchant Center Feed]]></title>
    <link>${this.escapeXml(storeUrl)}</link>
    <description><![CDATA[Product feed for Google Merchant Center and Performance Max campaigns.]]></description>
${itemsXml}
  </channel>
</rss>`.trim();
  }
}

export const feedService = new FeedService();
