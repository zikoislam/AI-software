import { getDbPool } from "../../database/connection";
import { NotFoundError, ConflictError } from "../../core/errors/app.error";
import { logger } from "../../core/utils/logger";
import {
  CreateCouponInput,
  UpdateCouponInput,
  ValidateCouponInput,
  CouponQueryInput,
} from "./coupons.schema";

export class CouponService {
  /**
   * List Coupons with pagination and search
   */
  async listCoupons(tenantId: string, query: CouponQueryInput) {
    const pool = await getDbPool();
    const req = pool.request();
    req.input("TenantContext", tenantId);
    req.input("TenantId", tenantId);
    req.input("Search", query.search ? `%${query.search.trim()}%` : null);
    req.input("Offset", (query.page - 1) * query.limit);
    req.input("Limit", query.limit);

    let whereClause = `WHERE TenantId = @TenantId`;
    if (query.search) {
      whereClause += ` AND (Code LIKE @Search)`;
    }
    if (query.status === "ACTIVE") {
      whereClause += ` AND IsActive = 1 AND (EndDate IS NULL OR EndDate >= SYSUTCDATETIME())`;
    } else if (query.status === "EXPIRED") {
      whereClause += ` AND EndDate < SYSUTCDATETIME()`;
    } else if (query.status === "INACTIVE") {
      whereClause += ` AND IsActive = 0`;
    }

    const countReq = pool.request();
    countReq.input("TenantContext", tenantId);
    countReq.input("TenantId", tenantId);
    countReq.input("Search", query.search ? `%${query.search.trim()}%` : null);

    const countResult = await countReq.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantContext;
      SELECT COUNT(*) AS total FROM dbo.Coupons ${whereClause};
    `);
    const total = countResult.recordset[0]?.total || 0;

    const dataResult = await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantContext;
      SELECT 
        Id, TenantId, Code, DiscountType, DiscountValue,
        MaxDiscountAmount, MinOrderAmount, TotalUsageLimit,
        UsageLimitPerCustomer, CurrentUsageCount, StartDate, EndDate,
        IsActive, CreatedAt, UpdatedAt
      FROM dbo.Coupons
      ${whereClause}
      ORDER BY CreatedAt DESC
      OFFSET @Offset ROWS FETCH NEXT @Limit ROWS ONLY;
    `);

    return {
      items: dataResult.recordset,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  }

  /**
   * Get single coupon by ID
   */
  async getCouponById(tenantId: string, id: string) {
    const pool = await getDbPool();
    const req = pool.request();
    req.input("TenantContext", tenantId);
    req.input("TenantId", tenantId);
    req.input("Id", id);

    const res = await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantContext;
      SELECT * FROM dbo.Coupons WHERE TenantId = @TenantId AND Id = @Id;
    `);

    if (!res.recordset[0]) {
      throw new NotFoundError("Coupon not found", "COUPON_NOT_FOUND");
    }

    return res.recordset[0];
  }

  /**
   * Create new coupon
   */
  async createCoupon(tenantId: string, input: CreateCouponInput) {
    const pool = await getDbPool();
    const req = pool.request();
    req.input("TenantContext", tenantId);
    req.input("TenantId", tenantId);
    req.input("Code", input.code);
    req.input("DiscountType", input.discountType);
    req.input("DiscountValue", input.discountValue);
    req.input("MaxDiscountAmount", input.maxDiscountAmount || null);
    req.input("MinOrderAmount", input.minOrderAmount);
    req.input("TotalUsageLimit", input.totalUsageLimit || null);
    req.input("UsageLimitPerCustomer", input.usageLimitPerCustomer);
    req.input("StartDate", input.startDate ? new Date(input.startDate) : new Date());
    req.input("EndDate", input.endDate ? new Date(input.endDate) : null);
    req.input("IsActive", input.isActive ? 1 : 0);

    try {
      const res = await req.query(`
        EXEC sp_set_session_context @key = N'TenantId', @value = @TenantContext;

        INSERT INTO dbo.Coupons (
          TenantId, Code, DiscountType, DiscountValue,
          MaxDiscountAmount, MinOrderAmount, TotalUsageLimit,
          UsageLimitPerCustomer, StartDate, EndDate, IsActive,
          CreatedAt, UpdatedAt
        )
        OUTPUT inserted.*
        VALUES (
          @TenantId, @Code, @DiscountType, @DiscountValue,
          @MaxDiscountAmount, @MinOrderAmount, @TotalUsageLimit,
          @UsageLimitPerCustomer, @StartDate, @EndDate, @IsActive,
          SYSUTCDATETIME(), SYSUTCDATETIME()
        );
      `);

      return res.recordset[0];
    } catch (err: any) {
      if (err.number === 2627 || err.number === 2601) {
        throw new ConflictError(`Coupon code "${input.code}" already exists.`, "COUPON_CODE_EXISTS");
      }
      throw err;
    }
  }

  /**
   * Update coupon
   */
  async updateCoupon(tenantId: string, id: string, input: UpdateCouponInput) {
    const existing = await this.getCouponById(tenantId, id);

    const pool = await getDbPool();
    const req = pool.request();
    req.input("TenantContext", tenantId);
    req.input("TenantId", tenantId);
    req.input("Id", id);
    req.input("Code", input.code !== undefined ? input.code : existing.Code);
    req.input("DiscountType", input.discountType !== undefined ? input.discountType : existing.DiscountType);
    req.input("DiscountValue", input.discountValue !== undefined ? input.discountValue : existing.DiscountValue);
    req.input("MaxDiscountAmount", input.maxDiscountAmount !== undefined ? input.maxDiscountAmount : existing.MaxDiscountAmount);
    req.input("MinOrderAmount", input.minOrderAmount !== undefined ? input.minOrderAmount : existing.MinOrderAmount);
    req.input("TotalUsageLimit", input.totalUsageLimit !== undefined ? input.totalUsageLimit : existing.TotalUsageLimit);
    req.input("UsageLimitPerCustomer", input.usageLimitPerCustomer !== undefined ? input.usageLimitPerCustomer : existing.UsageLimitPerCustomer);
    req.input("StartDate", input.startDate !== undefined ? (input.startDate ? new Date(input.startDate) : null) : existing.StartDate);
    req.input("EndDate", input.endDate !== undefined ? (input.endDate ? new Date(input.endDate) : null) : existing.EndDate);
    req.input("IsActive", input.isActive !== undefined ? (input.isActive ? 1 : 0) : existing.IsActive);

    const res = await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantContext;

      UPDATE dbo.Coupons
      SET 
        Code = @Code,
        DiscountType = @DiscountType,
        DiscountValue = @DiscountValue,
        MaxDiscountAmount = @MaxDiscountAmount,
        MinOrderAmount = @MinOrderAmount,
        TotalUsageLimit = @TotalUsageLimit,
        UsageLimitPerCustomer = @UsageLimitPerCustomer,
        StartDate = @StartDate,
        EndDate = @EndDate,
        IsActive = @IsActive,
        UpdatedAt = SYSUTCDATETIME()
      OUTPUT inserted.*
      WHERE TenantId = @TenantId AND Id = @Id;
    `);

    return res.recordset[0];
  }

  /**
   * Delete coupon
   */
  async deleteCoupon(tenantId: string, id: string) {
    const pool = await getDbPool();
    const req = pool.request();
    req.input("TenantContext", tenantId);
    req.input("TenantId", tenantId);
    req.input("Id", id);

    const res = await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantContext;
      DELETE FROM dbo.Coupons WHERE TenantId = @TenantId AND Id = @Id;
    `);

    if (res.rowsAffected[0] === 0) {
      throw new NotFoundError("Coupon not found", "COUPON_NOT_FOUND");
    }

    return { success: true };
  }

  /**
   * Validate Coupon for Checkout or Messenger/WhatsApp Bot
   */
  async validateCoupon(tenantId: string, input: ValidateCouponInput) {
    const pool = await getDbPool();
    const req = pool.request();
    req.input("TenantContext", tenantId);
    req.input("TenantId", tenantId);
    req.input("Code", input.code);

    const res = await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantContext;
      SELECT * FROM dbo.Coupons WHERE TenantId = @TenantId AND Code = @Code;
    `);

    const coupon = res.recordset[0];
    if (!coupon) {
      return {
        valid: false,
        code: input.code,
        message: `কুপন কোড "${input.code}" সঠিক নয়।`,
        reason: "INVALID_CODE",
      };
    }

    if (!coupon.IsActive) {
      return {
        valid: false,
        code: input.code,
        message: `কুপন কোডটি বর্তমানে নিষ্ক্রিয় রয়েছে।`,
        reason: "INACTIVE",
      };
    }

    const now = new Date();
    if (coupon.StartDate && new Date(coupon.StartDate) > now) {
      return {
        valid: false,
        code: input.code,
        message: `কুপনটি এখনো সক্রিয় হয়নি।`,
        reason: "NOT_STARTED",
      };
    }

    if (coupon.EndDate && new Date(coupon.EndDate) < now) {
      return {
        valid: false,
        code: input.code,
        message: `কুপনটির মেয়াদ উত্তীর্ণ হয়ে গেছে।`,
        reason: "EXPIRED",
      };
    }

    if (input.orderAmount < Number(coupon.MinOrderAmount)) {
      return {
        valid: false,
        code: input.code,
        minOrderAmount: Number(coupon.MinOrderAmount),
        message: `এই কুপনটি ব্যবহার করতে ন্যূনতম ৳${coupon.MinOrderAmount} এর অর্ডার প্রয়োজন।`,
        reason: "MIN_ORDER_NOT_MET",
      };
    }

    if (coupon.TotalUsageLimit !== null && coupon.CurrentUsageCount >= coupon.TotalUsageLimit) {
      return {
        valid: false,
        code: input.code,
        message: `দুঃখিত, এই কুপন ব্যবহারের সর্বোচ্চ সীমা শেষ হয়ে গেছে।`,
        reason: "USAGE_LIMIT_REACHED",
      };
    }

    // Check Customer Phone Limit in CouponUsages
    let cleanPhone = input.customerPhone.replace(/[^\d]/g, "");
    if (cleanPhone.startsWith("880")) cleanPhone = cleanPhone.slice(2);
    if (cleanPhone.startsWith("0")) cleanPhone = cleanPhone.slice(1);

    const usageReq = pool.request();
    usageReq.input("TenantContext", tenantId);
    usageReq.input("TenantId", tenantId);
    usageReq.input("CouponId", coupon.Id);
    usageReq.input("Phone", `%${cleanPhone}`);

    const usageRes = await usageReq.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantContext;
      SELECT COUNT(*) as count 
      FROM dbo.CouponUsages 
      WHERE TenantId = @TenantId AND CouponId = @CouponId AND CustomerPhone LIKE @Phone;
    `);

    const customerUsageCount = usageRes.recordset[0]?.count || 0;
    if (customerUsageCount >= coupon.UsageLimitPerCustomer) {
      return {
        valid: false,
        code: input.code,
        message: `আপনি ইতিমধ্যে এই কুপন কোডটি ব্যবহার করেছেন।`,
        reason: "CUSTOMER_LIMIT_REACHED",
      };
    }

    // Calculate discount amount
    let discountAmount = 0;
    const discountVal = Number(coupon.DiscountValue);

    if (coupon.DiscountType === "PERCENTAGE") {
      const calculated = (input.orderAmount * discountVal) / 100;
      if (coupon.MaxDiscountAmount !== null && coupon.MaxDiscountAmount !== undefined) {
        discountAmount = Math.min(calculated, Number(coupon.MaxDiscountAmount));
      } else {
        discountAmount = calculated;
      }
      discountAmount = Math.min(discountAmount, input.orderAmount);
    } else if (coupon.DiscountType === "FLAT") {
      discountAmount = Math.min(discountVal, input.orderAmount);
    } else if (coupon.DiscountType === "FREE_SHIPPING") {
      discountAmount = input.deliveryFee || 0;
    }

    discountAmount = Math.round(discountAmount * 100) / 100;
    const netPayable = Math.max(0, input.orderAmount + (input.deliveryFee || 0) - discountAmount);

    return {
      valid: true,
      couponId: coupon.Id,
      code: coupon.Code,
      discountType: coupon.DiscountType,
      discountValue: discountVal,
      discountAmount,
      netPayable,
      message: `কুপন কোড "${coupon.Code}" সফলভাবে যুক্ত হয়েছে! আপনি ৳${discountAmount} ছাড় পেয়েছেন।`,
    };
  }

  /**
   * Record coupon redemption on confirmed order
   */
  async recordUsage(
    tenantId: string,
    couponId: string,
    orderId: string,
    customerPhone: string,
    discountAmount: number
  ) {
    const pool = await getDbPool();
    const req = pool.request();
    req.input("TenantContext", tenantId);
    req.input("TenantId", tenantId);
    req.input("CouponId", couponId);
    req.input("OrderId", orderId);
    req.input("CustomerPhone", customerPhone);
    req.input("DiscountAmount", discountAmount);

    await req.query(`
      EXEC sp_set_session_context @key = N'TenantId', @value = @TenantContext;

      INSERT INTO dbo.CouponUsages (
        TenantId, CouponId, OrderId, CustomerPhone, DiscountAmount, UsedAt
      )
      VALUES (
        @TenantId, @CouponId, @OrderId, @CustomerPhone, @DiscountAmount, SYSUTCDATETIME()
      );

      UPDATE dbo.Coupons
      SET 
        CurrentUsageCount = CurrentUsageCount + 1,
        UpdatedAt = SYSUTCDATETIME()
      WHERE TenantId = @TenantId AND Id = @CouponId;
    `);

    logger.info("Coupon usage recorded", {
      tenantId,
      couponId,
      orderId,
      discountAmount,
    });
  }
}

export const couponService = new CouponService();
