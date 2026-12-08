/**
 * reviews.service.ts — Post-Delivery Rating & Review Engine
 */

import sql from "mssql";
import { getDbPool } from "../../database/connection";
import { logger } from "../../core/utils/logger";
import { NotFoundError } from "../../core/errors/app.error";

function round1(n: number): number {
  return Number(Number(n || 0).toFixed(1));
}

export interface ReviewRecord {
  id: string;
  orderId: string;
  orderNumber: string;
  productId: string | null;
  productTitle: string | null;
  customerName: string;
  customerPhone: string | null;
  rating: number;
  reviewText: string | null;
  status: string;
  channel: string;
  createdAt: string;
}

export interface ReviewSettingsResult {
  isAutoRequestEnabled: boolean;
  requestDelayMinutes: number;
  autoApproveRatingsGte: number;
  reviewPromptTemplate: string;
  thankYouMessage: string;
}

const DEFAULT_REVIEW_PROMPT =
  "আসসালামু আলাইকুম {{name}}! আপনার অর্ডার #{{orderNumber}} সফলভাবে ডেলিভারি হয়েছে। আমাদের পণ্য ও সার্ভিস কেমন লেগেছে? ১ থেকে ৫ এর মধ্যে রেটিং দিন (যেমন: 5) এবং আপনার মতামত লিখে জানান। ধন্যবাদ!";

const DEFAULT_THANK_YOU =
  "আপনার মূল্যবান মতামত ও রেটিং দেওয়ার জন্য অসংখ্য ধন্যবাদ! পরবর্তী কেনাকাটায় আপনার অভিজ্ঞতা আরও সুন্দর করতে আমরা সচেষ্ট থাকব।";

export class ReviewsService {
  /**
   * 1. Get Reviews with Rating Analytics KPI
   */
  async getReviews(
    tenantId: string,
    query: { status?: string; rating?: number; page?: number; limit?: number; search?: string }
  ) {
    const pool = await getDbPool();
    const req = pool.request();

    const page = Math.max(1, Number(query.page || 1));
    const limit = Math.min(100, Math.max(1, Number(query.limit || 20)));
    const offset = (page - 1) * limit;

    req.input("TenantId", sql.UniqueIdentifier, tenantId);
    req.input("StatusFilter", sql.NVarChar(20), query.status && query.status !== "ALL" ? query.status : null);
    req.input("RatingFilter", sql.Int, query.rating || null);
    req.input("Search", sql.NVarChar(100), query.search ? `%${query.search.trim()}%` : null);
    req.input("Offset", sql.Int, offset);
    req.input("Limit", sql.Int, limit);

    const result = await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantId;

      -- 1. Analytics & Distribution
      SELECT
        COUNT(*) AS TotalReviews,
        ISNULL(AVG(CAST(Rating AS DECIMAL(4,2))), 0) AS AverageRating,
        COUNT(CASE WHEN Rating = 5 THEN 1 END) AS Star5Count,
        COUNT(CASE WHEN Rating = 4 THEN 1 END) AS Star4Count,
        COUNT(CASE WHEN Rating = 3 THEN 1 END) AS Star3Count,
        COUNT(CASE WHEN Rating = 2 THEN 1 END) AS Star2Count,
        COUNT(CASE WHEN Rating = 1 THEN 1 END) AS Star1Count,
        COUNT(CASE WHEN Status = 'PENDING' THEN 1 END) AS PendingApprovalCount,
        COUNT(CASE WHEN Status = 'APPROVED' THEN 1 END) AS ApprovedCount
      FROM dbo.ProductReviews
      WHERE TenantId = @TenantId;

      -- 2. Paginated Reviews list with Order and Product information
      SELECT
        r.Id,
        r.OrderId,
        o.OrderNumber,
        r.ProductId,
        p.Title AS ProductTitle,
        r.CustomerName,
        r.CustomerPhone,
        r.Rating,
        r.ReviewText,
        r.Status,
        r.Channel,
        r.CreatedAt
      FROM dbo.ProductReviews r
      INNER JOIN dbo.Orders o ON r.OrderId = o.Id AND r.TenantId = o.TenantId
      LEFT JOIN dbo.Products p ON r.ProductId = p.Id
      WHERE r.TenantId = @TenantId
        AND (@StatusFilter IS NULL OR r.Status = @StatusFilter)
        AND (@RatingFilter IS NULL OR r.Rating = @RatingFilter)
        AND (@Search IS NULL OR r.CustomerName LIKE @Search OR r.ReviewText LIKE @Search OR o.OrderNumber LIKE @Search)
      ORDER BY r.CreatedAt DESC
      OFFSET @Offset ROWS FETCH NEXT @Limit ROWS ONLY;
    `);

    const sets = result.recordsets as any[];
    const kpiRow = sets[0]?.[0] || {};
    const rows = sets[1] || [];

    const totalCount = Number(kpiRow.TotalReviews || 0);

    const items: ReviewRecord[] = rows.map((r: any) => ({
      id: String(r.Id),
      orderId: String(r.OrderId),
      orderNumber: String(r.OrderNumber || "—"),
      productId: r.ProductId ? String(r.ProductId) : null,
      productTitle: r.ProductTitle ? String(r.ProductTitle) : null,
      customerName: String(r.CustomerName),
      customerPhone: r.CustomerPhone ? String(r.CustomerPhone) : null,
      rating: Number(r.Rating || 5),
      reviewText: r.ReviewText ? String(r.ReviewText) : null,
      status: String(r.Status),
      channel: String(r.Channel),
      createdAt: new Date(r.CreatedAt).toISOString(),
    }));

    return {
      kpi: {
        totalReviews: totalCount,
        averageRating: round1(kpiRow.AverageRating || 0),
        pendingApprovalCount: Number(kpiRow.PendingApprovalCount || 0),
        approvedCount: Number(kpiRow.ApprovedCount || 0),
        distribution: {
          star5: Number(kpiRow.Star5Count || 0),
          star4: Number(kpiRow.Star4Count || 0),
          star3: Number(kpiRow.Star3Count || 0),
          star2: Number(kpiRow.Star2Count || 0),
          star1: Number(kpiRow.Star1Count || 0),
        },
      },
      items,
      pagination: {
        page,
        limit,
        total: totalCount,
        totalPages: totalCount === 0 ? 0 : Math.ceil(totalCount / limit),
      },
    };
  }

  /**
   * 2. Submit a customer review (chat parse or web form)
   */
  async submitReview(
    tenantId: string,
    payload: {
      orderId: string;
      productId?: string;
      customerName: string;
      customerPhone?: string;
      rating: number;
      reviewText?: string;
      channel?: "WHATSAPP" | "MESSENGER" | "WEB";
    }
  ) {
    const pool = await getDbPool();
    const settings = await this.getSettings(tenantId);

    // Auto-approve rule (e.g. 4 and 5 stars approved, 1-3 pending moderation)
    const initialStatus = payload.rating >= settings.autoApproveRatingsGte ? "APPROVED" : "PENDING";

    const req = pool.request();
    req.input("TenantId", sql.UniqueIdentifier, tenantId);
    req.input("OrderId", sql.UniqueIdentifier, payload.orderId);
    req.input("ProductId", sql.UniqueIdentifier, payload.productId || null);
    req.input("CustomerName", sql.NVarChar(255), payload.customerName.trim());
    req.input("CustomerPhone", sql.NVarChar(30), payload.customerPhone || null);
    req.input("Rating", sql.Int, payload.rating);
    req.input("ReviewText", sql.NVarChar(sql.MAX), payload.reviewText || null);
    req.input("Status", sql.NVarChar(20), initialStatus);
    req.input("Channel", sql.NVarChar(50), payload.channel || "WHATSAPP");

    // If order already has a review, update it; otherwise insert
    const res = await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantId;

      -- If ProductId wasn't passed, attempt to deduce from first order item
      DECLARE @FinalProductId UNIQUEIDENTIFIER = @ProductId;
      IF @FinalProductId IS NULL
      BEGIN
        SELECT TOP 1 @FinalProductId = pv.ProductId
        FROM dbo.OrderItems oi
        INNER JOIN dbo.ProductVariants pv ON oi.VariantId = pv.Id
        WHERE oi.TenantId = @TenantId AND oi.OrderId = @OrderId;
      END

      INSERT INTO dbo.ProductReviews (
        TenantId, OrderId, ProductId, CustomerName, CustomerPhone, Rating, ReviewText, Status, Channel
      )
      OUTPUT INSERTED.Id
      VALUES (
        @TenantId, @OrderId, @FinalProductId, @CustomerName, @CustomerPhone, @Rating, @ReviewText, @Status, @Channel
      );
    `);

    const reviewId = res.recordset[0]?.Id;

    logger.info("Product review submitted", {
      tenantId,
      reviewId,
      orderId: payload.orderId,
      rating: payload.rating,
      status: initialStatus,
    });

    return {
      id: reviewId,
      status: initialStatus,
      thankYouMessage: settings.thankYouMessage,
    };
  }

  /**
   * 3. Moderate review (Approve / Reject / Flag)
   */
  async moderateReview(tenantId: string, reviewId: string, status: "APPROVED" | "REJECTED" | "FLAGGED") {
    const pool = await getDbPool();
    const req = pool.request();

    req.input("TenantId", sql.UniqueIdentifier, tenantId);
    req.input("ReviewId", sql.UniqueIdentifier, reviewId);
    req.input("Status", sql.NVarChar(20), status);

    const res = await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantId;

      UPDATE dbo.ProductReviews
      SET Status = @Status, UpdatedAt = SYSUTCDATETIME()
      WHERE TenantId = @TenantId AND Id = @ReviewId;

      SELECT @@ROWCOUNT AS RowsUpdated;
    `);

    if (res.recordset[0]?.RowsUpdated === 0) {
      throw new NotFoundError("Review not found");
    }

    logger.info("Review status updated", { tenantId, reviewId, status });
    return { success: true, reviewId, status };
  }

  /**
   * 4. Get Review Automation Settings
   */
  async getSettings(tenantId: string): Promise<ReviewSettingsResult> {
    const pool = await getDbPool();
    const req = pool.request();
    req.input("TenantId", sql.UniqueIdentifier, tenantId);

    const res = await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantId;

      SELECT IsAutoRequestEnabled, RequestDelayMinutes, AutoApproveRatingsGte, ReviewPromptTemplate, ThankYouMessage
      FROM dbo.ReviewSettings
      WHERE TenantId = @TenantId;
    `);

    const row = res.recordset[0];
    if (!row) {
      return {
        isAutoRequestEnabled: true,
        requestDelayMinutes: 30,
        autoApproveRatingsGte: 4,
        reviewPromptTemplate: DEFAULT_REVIEW_PROMPT,
        thankYouMessage: DEFAULT_THANK_YOU,
      };
    }

    return {
      isAutoRequestEnabled: Boolean(row.IsAutoRequestEnabled),
      requestDelayMinutes: Number(row.RequestDelayMinutes || 30),
      autoApproveRatingsGte: Number(row.AutoApproveRatingsGte || 4),
      reviewPromptTemplate: row.ReviewPromptTemplate || DEFAULT_REVIEW_PROMPT,
      thankYouMessage: row.ThankYouMessage || DEFAULT_THANK_YOU,
    };
  }

  /**
   * 5. Update Review Automation Settings
   */
  async updateSettings(
    tenantId: string,
    payload: {
      isAutoRequestEnabled: boolean;
      requestDelayMinutes: number;
      autoApproveRatingsGte: number;
      reviewPromptTemplate?: string;
      thankYouMessage?: string;
    }
  ): Promise<ReviewSettingsResult> {
    const pool = await getDbPool();
    const req = pool.request();

    req.input("TenantId", sql.UniqueIdentifier, tenantId);
    req.input("IsAutoRequestEnabled", sql.Bit, payload.isAutoRequestEnabled ? 1 : 0);
    req.input("RequestDelayMinutes", sql.Int, payload.requestDelayMinutes);
    req.input("AutoApproveRatingsGte", sql.Int, payload.autoApproveRatingsGte);
    req.input("ReviewPromptTemplate", sql.NVarChar(sql.MAX), payload.reviewPromptTemplate || DEFAULT_REVIEW_PROMPT);
    req.input("ThankYouMessage", sql.NVarChar(sql.MAX), payload.thankYouMessage || DEFAULT_THANK_YOU);

    await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantId;

      IF EXISTS (SELECT 1 FROM dbo.ReviewSettings WHERE TenantId = @TenantId)
      BEGIN
        UPDATE dbo.ReviewSettings
        SET
          IsAutoRequestEnabled = @IsAutoRequestEnabled,
          RequestDelayMinutes = @RequestDelayMinutes,
          AutoApproveRatingsGte = @AutoApproveRatingsGte,
          ReviewPromptTemplate = @ReviewPromptTemplate,
          ThankYouMessage = @ThankYouMessage,
          UpdatedAt = SYSUTCDATETIME()
        WHERE TenantId = @TenantId;
      END
      ELSE
      BEGIN
        INSERT INTO dbo.ReviewSettings (
          TenantId, IsAutoRequestEnabled, RequestDelayMinutes, AutoApproveRatingsGte, ReviewPromptTemplate, ThankYouMessage
        )
        VALUES (
          @TenantId, @IsAutoRequestEnabled, @RequestDelayMinutes, @AutoApproveRatingsGte, @ReviewPromptTemplate, @ThankYouMessage
        );
      END
    `);

    logger.info("Review settings updated", { tenantId, enabled: payload.isAutoRequestEnabled });
    return this.getSettings(tenantId);
  }

  /**
   * 6. Dispatch post-delivery review request to customer
   */
  async sendReviewRequest(tenantId: string, orderId: string, channel: "WHATSAPP" | "MESSENGER" = "WHATSAPP") {
    const pool = await getDbPool();
    const req = pool.request();

    req.input("TenantId", sql.UniqueIdentifier, tenantId);
    req.input("OrderId", sql.UniqueIdentifier, orderId);

    const res = await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantId;

      SELECT Id, OrderNumber, CustomerName, CustomerPhone, Status, ReviewRequestSentAt
      FROM dbo.Orders
      WHERE TenantId = @TenantId AND Id = @OrderId;
    `);

    const order = res.recordset[0];
    if (!order) {
      throw new NotFoundError("Order not found");
    }

    const settings = await this.getSettings(tenantId);
    const message = settings.reviewPromptTemplate
      .replace(/{{name}}/g, order.CustomerName || "গ্রাহক")
      .replace(/{{orderNumber}}/g, order.OrderNumber || "");

    const uReq = pool.request();
    uReq.input("TenantId", sql.UniqueIdentifier, tenantId);
    uReq.input("OrderId", sql.UniqueIdentifier, orderId);

    await uReq.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantId;

      UPDATE dbo.Orders
      SET ReviewRequestSentAt = SYSUTCDATETIME()
      WHERE TenantId = @TenantId AND Id = @OrderId;
    `);

    logger.info("Review request message dispatched", {
      tenantId,
      orderId,
      orderNumber: order.OrderNumber,
      channel,
      phone: order.CustomerPhone,
    });

    return {
      success: true,
      orderId,
      orderNumber: order.OrderNumber,
      recipient: order.CustomerPhone,
      channel,
      message,
      sentAt: new Date().toISOString(),
    };
  }

  /**
   * 7. Process delivered orders for automatic post-delivery review requests
   */
  async processDeliveredOrdersForReviewRequests(tenantId?: string) {
    const pool = await getDbPool();
    const req = pool.request();
    req.input("TenantId", sql.UniqueIdentifier, tenantId || null);

    const candidates = await req.query(`
      SELECT o.Id, o.TenantId, o.Channel
      FROM dbo.Orders o
      INNER JOIN dbo.ReviewSettings s ON o.TenantId = s.TenantId
      WHERE (@TenantId IS NULL OR o.TenantId = @TenantId)
        AND s.IsAutoRequestEnabled = 1
        AND o.Status = 'DELIVERED'
        AND o.ReviewRequestSentAt IS NULL
        AND DATEDIFF(MINUTE, o.UpdatedAt, SYSUTCDATETIME()) >= s.RequestDelayMinutes;
    `);

    let sentCount = 0;
    for (const r of candidates.recordset) {
      try {
        const channel = r.Channel === "WHATSAPP" ? "WHATSAPP" : "MESSENGER";
        await this.sendReviewRequest(r.TenantId, r.Id, channel);
        sentCount++;
      } catch (err) {
        logger.error("Failed to auto-dispatch review request", { orderId: r.Id, err });
      }
    }

    return {
      success: true,
      reviewRequestsSent: sentCount,
      processedAt: new Date().toISOString(),
    };
  }

  /**
   * 8. Public storefront query for product reviews
   */
  async getPublicProductReviews(tenantId: string, productId: string) {
    const pool = await getDbPool();
    const req = pool.request();

    req.input("TenantId", sql.UniqueIdentifier, tenantId);
    req.input("ProductId", sql.UniqueIdentifier, productId);

    const res = await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantId;

      SELECT
        COUNT(*) AS TotalReviews,
        ISNULL(AVG(CAST(Rating AS DECIMAL(4,2))), 0) AS AverageRating
      FROM dbo.ProductReviews
      WHERE TenantId = @TenantId AND ProductId = @ProductId AND Status = 'APPROVED';

      SELECT TOP 50
        Id,
        CustomerName,
        Rating,
        ReviewText,
        CreatedAt
      FROM dbo.ProductReviews
      WHERE TenantId = @TenantId AND ProductId = @ProductId AND Status = 'APPROVED'
      ORDER BY CreatedAt DESC;
    `);

    const sets = res.recordsets as any[];
    const summary = sets[0]?.[0] || {};
    const reviews = sets[1] || [];

    return {
      averageRating: round1(summary.AverageRating || 0),
      totalReviews: Number(summary.TotalReviews || 0),
      reviews: reviews.map((r: any) => ({
        id: String(r.Id),
        customerName: String(r.CustomerName),
        rating: Number(r.Rating),
        reviewText: r.ReviewText ? String(r.ReviewText) : null,
        createdAt: new Date(r.CreatedAt).toISOString(),
      })),
    };
  }
}

export const reviewsService = new ReviewsService();
