/**
 * conversational-checkout.service.ts — Conversational Checkout & Automated Order Engine
 *
 * Implements:
 * 1. Bengali & English entity extraction (Phone, Name, Address, Product, Size)
 * 2. Bengali numeral normalization (০-৯ -> 0-9)
 * 3. Redis-backed multi-turn Checkout Session State Machine
 * 4. Automatic delivery zone & fee calculation (Inside Dhaka ৳70 vs Outside Dhaka ৳130)
 * 5. Automated Order Confirmation Card & Summary formatting
 * 6. Direct execution into ordersService.createOrder (with ACID stock reservation & RLS)
 */

import { getDbPool } from "../../database/connection";
import { getRedisClient } from "../../core/config/redis";
import { logger } from "../../core/utils/logger";
import { ordersService } from "../orders/orders.service";
import { logisticsService } from "../logistics/logistics.service";
import { addressNormalizer } from "../webhooks/normalizers/address.normalizer";
import { normalizeBdPhoneNumber } from "../webhooks/normalizers/phone.normalizer";
import { couponService } from "../coupons/coupons.service";
import { conditionalCodService } from "../risk/conditional-cod.service";
import { incompleteOrdersService } from "../incomplete-orders/incomplete-orders.service";

export interface CheckoutSession {
  tenantId: string;
  platform: "FACEBOOK" | "WHATSAPP" | "INSTAGRAM";
  customerSenderId: string;
  stage: "COLLECTING_INFO" | "AWAITING_CONFIRMATION" | "CONFIRMED" | "CANCELLED";
  productId?: string;
  productTitle?: string;
  variantId?: string;
  variantSku?: string;
  size?: string;
  quantity: number;
  unitPrice: number;
  customerName?: string;
  customerPhone?: string;
  customerAddress?: string;
  district?: string;
  thana?: string;
  deliveryZone?: "INSIDE_DHAKA" | "OUTSIDE_DHAKA";
  deliveryFee?: number;
  couponCode?: string;
  discountAmount?: number;
  totalAmount?: number;
  createdAt: number;
}

export interface CheckoutHandleResult {
  isCheckoutFlow: boolean;
  replyText?: string;
  orderCreated?: any;
  quickReplies?: Array<{ title: string; payload: string }>;
}

const BENGALI_DIGITS: Record<string, string> = {
  "০": "0", "১": "1", "২": "2", "৩": "3", "৪": "4",
  "৫": "5", "৬": "6", "৭": "7", "৮": "8", "৯": "9",
};

export class ConversationalCheckoutService {
  private readonly SESSION_TTL_SECONDS = 1800; // 30 minutes

  /**
   * Main entry point: Evaluates whether this message is part of conversational checkout
   */
  async handleCheckout(params: {
    tenantId: string;
    platform: "FACEBOOK" | "WHATSAPP" | "INSTAGRAM";
    customerSenderId: string;
    messageText: string;
    matchedProductId?: string | null;
  }): Promise<CheckoutHandleResult> {
    const { tenantId, platform, customerSenderId, messageText, matchedProductId } = params;
    const cleanText = (messageText || "").trim();
    if (!cleanText) {
      return { isCheckoutFlow: false };
    }

    const sessionKey = this.getSessionKey(tenantId, platform, customerSenderId);
    let session = await this.getSession(sessionKey);

    // 1. If customer is in AWAITING_CONFIRMATION stage:
    if (session && session.stage === "AWAITING_CONFIRMATION") {
      // Check for Affirmative Confirmation ("হ্যাঁ", "yes", "confirm", etc.)
      if (this.isConfirmationWord(cleanText)) {
        return await this.finalizeOrder(session, sessionKey);
      }

      // Check for Cancellation ("না", "cancel", "বাতিল", etc.)
      if (this.isCancellationWord(cleanText)) {
        await this.clearSession(sessionKey);
        return {
          isCheckoutFlow: true,
          replyText: "আপনার অর্ডারটি বাতিল করা হয়েছে। নতুন কোনো তথ্য বা পণ্য দেখতে চাইলে যেকোনো সময় মেসেজ দিন। ধন্যবাদ!",
        };
      }
    }

    // 2. Parse Checkout Entities from current message
    const parsed = await this.parseEntities(cleanText, tenantId, session, matchedProductId);

    // If message is not an order attempt and has no order entities or active session, return false
    const hasOrderIntent = this.detectOrderIntent(cleanText) || !!parsed.phone || !!parsed.address;
    if (!session && !hasOrderIntent && !parsed.phone && !parsed.address) {
      return { isCheckoutFlow: false };
    }

    // 3. Merge parsed entities into session or create new one
    if (!session) {
      session = {
        tenantId,
        platform,
        customerSenderId,
        stage: "COLLECTING_INFO",
        quantity: 1,
        unitPrice: 0,
        createdAt: Date.now(),
      };
    }

    // Apply parsed values
    if (parsed.customerName) session.customerName = parsed.customerName;
    if (parsed.phone) session.customerPhone = parsed.phone;
    if (parsed.address) session.customerAddress = parsed.address;
    if (parsed.size) session.size = parsed.size;
    if (parsed.productId) session.productId = parsed.productId;
    if (parsed.productTitle) session.productTitle = parsed.productTitle;
    if (parsed.variantId) session.variantId = parsed.variantId;
    if (parsed.variantSku) session.variantSku = parsed.variantSku;
    if (parsed.unitPrice) session.unitPrice = parsed.unitPrice;
    if (parsed.district) session.district = parsed.district;
    if (parsed.thana) session.thana = parsed.thana;
    if (parsed.deliveryZone) session.deliveryZone = parsed.deliveryZone;
    if (parsed.deliveryFee !== undefined) session.deliveryFee = parsed.deliveryFee;
    if (parsed.couponCode) session.couponCode = parsed.couponCode;

    // If product details are still missing in session, try to locate from matchedProductId or catalog
    if (!session.variantId && (matchedProductId || session.productId)) {
      const prodId = matchedProductId || session.productId;
      const variant = await this.findVariantForProduct(tenantId, prodId!, session.size);
      if (variant) {
        session.productId = variant.productId;
        session.productTitle = variant.productTitle;
        session.variantId = variant.variantId;
        session.variantSku = variant.sku;
        session.unitPrice = variant.price;
        if (!session.size && variant.size) session.size = variant.size;
      }
    }

    // 4. Validate completeness of required order fields
    // Required: Variant/Product, Valid Phone, Address
    const hasProduct = !!session.variantId;
    const hasPhone = !!session.customerPhone;
    const hasAddress = !!session.customerAddress;

    // Check for invalid phone length alert
    if (parsed.isInvalidPhone) {
      await this.saveSession(sessionKey, session);
      return {
        isCheckoutFlow: true,
        replyText: "আপনার ফোন নম্বরটি অসম্পূর্ণ মনে হচ্ছে। অনুগ্রহ করে ১১ ডিজিটের সঠিক মোবাইল নম্বরটি লিখে পাঠান (যেমন: 017XXXXXXXX)।",
      };
    }

    // Case A: Missing Address
    if (hasProduct && hasPhone && !hasAddress) {
      await this.saveSession(sessionKey, session);
      const namePart = session.customerName ? ` ${session.customerName}` : "";
      return {
        isCheckoutFlow: true,
        replyText: `ধন্যবাদ${namePart}! আপনার অর্ডারটি সম্পন্ন করতে অনুগ্রহ করে আপনার সম্পূর্ণ ডেলিভারি ঠিকানা (বাসা/রোড, এলাকা ও জেলা) লিখে পাঠান।`,
      };
    }

    // Case B: Missing Phone
    if (hasProduct && !hasPhone && hasAddress) {
      await this.saveSession(sessionKey, session);
      return {
        isCheckoutFlow: true,
        replyText: `আপনার ডেলিভারি ঠিকানা পেয়েছি। অর্ডার কনফার্মেশনের জন্য অনুগ্রহ করে আপনার ১১ ডিজিটের মোবাইল নম্বরটি লিখে পাঠান।`,
      };
    }

    // Case C: Missing Product Context
    if (!hasProduct && (hasPhone || hasAddress)) {
      await this.saveSession(sessionKey, session);
      return {
        isCheckoutFlow: true,
        replyText: `আপনার নাম ও ঠিকানা পেয়েছি। আপনি আমাদের কোন প্রোডাক্টটি এবং কোন সাইজে নিতে চান তা দয়া করে লিখে জানান।`,
      };
    }

    // Case D: All Required Info Present -> Calculate Fee & Show Order Summary Card!
    if (hasProduct && hasPhone && hasAddress) {
      // Calculate delivery fee & zone
      const addressText = `${session.customerAddress}${session.district ? `, ${session.district}` : ""}`;
      const geo = await addressNormalizer.normalizeAddress(addressText);
      const deliveryZone = geo.deliveryZone || (this.isDhakaAddress(addressText) ? "INSIDE_DHAKA" : "OUTSIDE_DHAKA");
      const deliveryFee = deliveryZone === "INSIDE_DHAKA" ? 70 : 130;
      const subtotal = session.unitPrice * (session.quantity || 1);

      // Validate coupon if present
      let discountAmount = 0;
      let couponMessage = "";
      if (session.couponCode && session.customerPhone) {
        const couponVal = await couponService.validateCoupon(tenantId, {
          code: session.couponCode,
          orderAmount: subtotal,
          deliveryFee,
          customerPhone: session.customerPhone,
        });

        if (couponVal.valid) {
          discountAmount = couponVal.discountAmount || 0;
          session.discountAmount = discountAmount;
          couponMessage = `\n🎁 কুপন ছাড় (${session.couponCode}): -৳${discountAmount.toLocaleString()}`;
        } else {
          session.couponCode = undefined;
          session.discountAmount = 0;
        }
      }

      const totalAmount = Math.max(0, subtotal + deliveryFee - discountAmount);

      session.district = geo.district || (deliveryZone === "INSIDE_DHAKA" ? "Dhaka" : "Outside Dhaka");
      session.thana = geo.thana || (deliveryZone === "INSIDE_DHAKA" ? "Dhaka City" : "General");
      session.deliveryZone = deliveryZone;
      session.deliveryFee = deliveryFee;
      session.totalAmount = totalAmount;
      session.stage = "AWAITING_CONFIRMATION";

      await this.saveSession(sessionKey, session);

      const zoneText = deliveryZone === "INSIDE_DHAKA" ? "ঢাকার ভেতরে" : "ঢাকার বাইরে";
      const sizeStr = session.size ? ` (সাইজ: ${session.size})` : "";
      const customerNameStr = session.customerName || "সম্মানিত গ্রাহক";
      const displayPhone = session.customerPhone?.startsWith("+880")
        ? "0" + session.customerPhone.substring(4)
        : session.customerPhone;

      const summaryCard =
        `🛍️ আপনার অর্ডারের বিবরণ:\n` +
        `───────────────────────\n` +
        `📌 প্রোডাক্ট: ${session.productTitle}${sizeStr}\n` +
        `💰 পণ্যের মূল্য: ৳${subtotal.toLocaleString()}\n` +
        `🚚 ডেলিভারি চার্জ: ৳${deliveryFee} (${zoneText})` +
        couponMessage + `\n` +
        `💵 সর্বমোট বিল: ৳${totalAmount.toLocaleString()} (ক্যাশ অন ডেলিভারি)\n\n` +
        `👤 নাম: ${customerNameStr}\n` +
        `📞 মোবাইল: ${displayPhone}\n` +
        `📍 ঠিকানা: ${session.customerAddress}\n` +
        `───────────────────────\n` +
        `অর্ডারটি কনফার্ম করতে অনুগ্রহ করে 'হ্যাঁ' বা 'কনফার্ম' লিখে উত্তর দিন।\n` +
        `বাতিল করতে চাইলে 'না' লিখুন।`;

      // Asynchronously track incomplete checkout for 1h/24h abandoned recovery
      incompleteOrdersService.captureIncompleteOrder(session.tenantId, {
        platform: session.platform,
        customerSenderId: session.customerSenderId,
        customerName: session.customerName,
        customerPhone: session.customerPhone,
        customerAddress: session.customerAddress,
        district: session.district,
        thana: session.thana,
        cartItems: [
          {
            productId: session.productId,
            title: session.productTitle || "Selected Product",
            variantId: session.variantId,
            sku: session.variantSku,
            size: session.size,
            quantity: session.quantity || 1,
            unitPrice: session.unitPrice || 0,
          },
        ],
        totalAmount: session.totalAmount || 0,
        dropoffStage: "AWAITING_CONFIRMATION",
      }).catch((err) => logger.warn("Failed to capture incomplete order async", { err }));

      return {
        isCheckoutFlow: true,
        replyText: summaryCard,
        quickReplies: [
          { title: "✅ অর্ডার কনফার্ম", payload: "CONFIRM_ORDER" },
          { title: "❌ বাতিল করুন", payload: "CANCEL_ORDER" },
        ],
      };
    }

    // If partial details exist and we are guiding customer
    if (session.stage === "COLLECTING_INFO") {
      await this.saveSession(sessionKey, session);
      return {
        isCheckoutFlow: true,
        replyText: "অর্ডারটি প্রসেস করতে অনুগ্রহ করে আপনার নাম, মোবাইল নম্বর এবং সম্পূর্ণ ডেলিভারি ঠিকানা লিখে পাঠান।",
      };
    }

    return { isCheckoutFlow: false };
  }

  /**
   * Finalizes the pending order in database using OrdersService
   */
  private async finalizeOrder(session: CheckoutSession, sessionKey: string): Promise<CheckoutHandleResult> {
    try {
      if (!session.variantId || !session.customerPhone || !session.customerAddress) {
        return {
          isCheckoutFlow: true,
          replyText: "অর্ডারের কিছু তথ্য অপূর্ণ রয়েছে। অনুগ্রহ করে পুনরায় আপনার ফোন ও ঠিকানা লিখে পাঠান।",
        };
      }

      // Create order via OrdersService (ACID pessimistic locking & inventory deduction)
      const order = await ordersService.createOrder({
        tenantId: session.tenantId,
        customerName: session.customerName || "Customer",
        customerPhone: session.customerPhone,
        customerAddress: session.customerAddress,
        district: session.district || "Dhaka",
        thana: session.thana || "Dhaka City",
        items: [
          {
            variantId: session.variantId,
            quantity: session.quantity || 1,
          },
        ],
        advancePaid: 0,
        couponCode: session.couponCode || null,
        channel: session.platform === "WHATSAPP" ? "WHATSAPP" : "FACEBOOK_CHAT",
      });

      // Mark any prior incomplete checkout as converted/recovered
      if (order?.id && session.customerPhone) {
        incompleteOrdersService
          .captureIncompleteOrder(session.tenantId, {
            platform: session.platform,
            customerSenderId: session.customerSenderId,
            customerPhone: session.customerPhone,
            cartItems: [
              {
                title: session.productTitle || "Product",
                quantity: session.quantity || 1,
                unitPrice: session.unitPrice || 0,
              },
            ],
            totalAmount: session.totalAmount || 0,
            dropoffStage: "AWAITING_CONFIRMATION",
          })
          .then((res) => {
            if (res?.id) {
              incompleteOrdersService.markAsRecovered(session.tenantId, res.id, order.id);
            }
          })
          .catch(() => {});
      }

      // If Cash On Delivery is locked due to high fraud risk / previous RTO history
      if (order.isCodLocked) {
        const fraudSettings = await conditionalCodService.getSettings(session.tenantId);
        const prompt = conditionalCodService.formatPaymentPrompt(fraudSettings, {
          orderNumber: order.orderNumber,
          customerName: order.customerName,
          advanceRequired: Number(order.advanceCourierChargeRequired) || 130,
        });

        await this.clearSession(sessionKey);

        logger.info("Order COD locked; advance payment prompt dispatched in chat", {
          orderNumber: order.orderNumber,
          advanceRequired: order.advanceCourierChargeRequired,
        });

        return {
          isCheckoutFlow: true,
          replyText: prompt,
          orderCreated: order,
        };
      }

      // Auto Courier Dispatch (Steadfast by default)
      let courierBooking: any = null;
      try {
        courierBooking = await logisticsService.dispatchOrder(
          session.tenantId,
          order.id,
          "STEADFAST"
        );
        logger.info("Auto courier dispatch completed", {
          orderNumber: order.orderNumber,
          courier: courierBooking?.courierName,
          trackingCode: courierBooking?.trackingCode,
        });
      } catch (courierErr: any) {
        logger.warn("Auto courier dispatch skipped or deferred", {
          orderNumber: order.orderNumber,
          error: courierErr?.message,
        });
      }

      // Clear session after successful order placement
      await this.clearSession(sessionKey);

      const sizeStr = session.size ? ` (${session.size})` : "";
      let courierNotice = "";
      if (courierBooking?.trackingCode) {
        courierNotice =
          `\n🚚 কুরিয়ার: ${courierBooking.courierName}\n` +
          `🔖 ট্র্যাকিং কোড: #${courierBooking.trackingCode}\n` +
          (courierBooking.trackingUrl ? `🔗 ট্র্যাকিং লিংক: ${courierBooking.trackingUrl}\n` : "");
      } else {
        courierNotice = `\n🚚 ডেলিভারি ঠিকানা: ${order.customerAddress}, ${order.district}\n`;
      }

      const confirmationReply =
        `🎉 আপনার অর্ডারটি সফলভাবে গ্রহণ করা হয়েছে!\n\n` +
        `📦 অর্ডার নম্বর: #${order.orderNumber}\n` +
        `🏷️ প্রোডাক্ট: ${session.productTitle}${sizeStr}\n` +
        `💵 সর্বমোট মূল্য: ৳${Number(order.codAmount).toLocaleString()} (ক্যাশ অন ডেলিভারি)${courierNotice}\n` +
        `আমাদের ডেলিভারি টিম খুব শীঘ্রই আপনার সাথে যোগাযোগ করবে। ধন্যবাদ আমাদের সাথে কেনাকাটা করার জন্য! ❤️`;

      logger.info("Conversational checkout order placed successfully", {
        orderNumber: order.orderNumber,
        customerPhone: order.customerPhone,
        tenantId: session.tenantId,
      });

      return {
        isCheckoutFlow: true,
        replyText: confirmationReply,
        orderCreated: order,
      };
    } catch (err: any) {
      logger.error("Failed to finalize conversational checkout order", {
        error: err?.message,
        session,
      });

      if (err?.code === "STOCK_CONCURRENCY_ERROR" || err?.message?.includes("Insufficient")) {
        await this.clearSession(sessionKey);
        return {
          isCheckoutFlow: true,
          replyText: `দুঃখিত, এই মুহূর্তেই প্রোডাক্টটির স্টক শেষ হয়ে গেছে! অনুগ্রহ করে অন্য কোনো সাইজ বা প্রোডাক্ট বেছে নেওয়ার অনুরোধ রইল।`,
        };
      }

      return {
        isCheckoutFlow: true,
        replyText: `অর্ডারটি তৈরি করার সময় একটি সমস্যা হয়েছে। আমাদের একজন সাপোর্ট এক্সিকিউটিভ শীঘ্রই আপনার সাথে যোগাযোগ করবেন।`,
      };
    }
  }

  /**
   * Parses entities from Bengali and English text
   */
  private async parseEntities(
    rawText: string,
    tenantId: string,
    currentSession?: CheckoutSession | null,
    matchedProductId?: string | null
  ): Promise<{
    phone?: string;
    isInvalidPhone?: boolean;
    customerName?: string;
    address?: string;
    size?: string;
    productId?: string;
    productTitle?: string;
    variantId?: string;
    variantSku?: string;
    unitPrice?: number;
    district?: string;
    thana?: string;
    deliveryZone?: "INSIDE_DHAKA" | "OUTSIDE_DHAKA";
    deliveryFee?: number;
    couponCode?: string;
  }> {
    const result: any = {};

    // 1. Convert Bengali numerals to ASCII
    let convertedText = "";
    for (const ch of rawText) {
      convertedText += BENGALI_DIGITS[ch] !== undefined ? BENGALI_DIGITS[ch] : ch;
    }

    // 2. Extract Phone Number
    const phoneMatch = convertedText.match(/(?:(?:\+?88)?01[3-9]\d{8})/);
    if (phoneMatch) {
      try {
        result.phone = normalizeBdPhoneNumber(phoneMatch[0]);
      } catch {
        result.isInvalidPhone = true;
      }
    } else {
      // Check if user attempted to type a phone number but it's malformed (e.g. 8-10 digits)
      const partialPhone = convertedText.match(/(?:ফোন|phone|mobile|মোবাইল|নাম্বার|number)\s*[:ঃ\-]?\s*(\+?[\d\s\-]{7,15})/i);
      if (partialPhone) {
        result.isInvalidPhone = true;
      }
    }

    // 3. Extract Customer Name
    const nameMatch = rawText.match(/(?:নাম|name)\s*[:ঃ\-]\s*([^\n,।]+)/i);
    if (nameMatch && nameMatch[1]) {
      const candidate = nameMatch[1].trim();
      if (candidate.length >= 2 && candidate.length <= 60 && !/(?:ফোন|ঠিকানা|সাইজ|phone|address)/i.test(candidate)) {
        result.customerName = candidate;
      }
    }

    // 4. Extract Address
    const addressMatch = rawText.match(/(?:ঠিকানা|address|এড্রেস|লোকেশন|location)\s*[:ঃ\-]\s*([^\n।]+)/i);
    if (addressMatch && addressMatch[1]) {
      const candidate = addressMatch[1].trim();
      if (candidate.length >= 5) {
        result.address = candidate;
      }
    } else {
      // Look for typical BD locality markers in freeform text
      const localityRegex = /(?:মিরপুর|ধানমন্ডি|উত্তরা|গুলশান|বনানী|মোহাম্মদপুর|যাত্রাবাড়ী|মহাখালী|বাড্ডা|মতিঝিল|চকবাজার|বাসা|রোড|সেক্টর|গ্রাম|পোস্ট|থানা|জেলা|ঢাকা|চট্টগ্রাম|সিলেট|খুলনা|রাজশাহী|বরিশাল|রংপুর|ময়মনসিংহ|কুমিল্লা|গাজীপুর|নারায়ণগঞ্জ|সাভার)[\w\s,.\-0-9০-৯/]+/i;
      const match = rawText.match(localityRegex);
      if (match && match[0].trim().length >= 6 && !/(?:দাম|টাকা|প্রাইস)/i.test(match[0])) {
        // Strip out any trailing phone number if attached
        result.address = match[0].replace(/01[3-9]\d{8}/g, "").trim();
      }
    }

    // 5. Extract Size
    const sizeMatch = rawText.match(/(?:সাইজ|size)\s*[:ঃ\-]?\s*([a-zA-Z0-9]+)/i);
    if (sizeMatch && sizeMatch[1]) {
      result.size = sizeMatch[1].trim().toUpperCase();
    } else {
      const standaloneSize = rawText.match(/\b(XXXL|XXL|XL|L|M|S|38|40|42|44|46)\b/i);
      if (standaloneSize) {
        result.size = standaloneSize[1].toUpperCase();
      }
    }

    // 6. Extract Product Details from DB if not already in session
    const targetProductId = matchedProductId || currentSession?.productId;
    const searchKeywords = this.extractProductKeywords(rawText);

    if (searchKeywords.length > 0 || targetProductId) {
      const variant = await this.queryProductAndVariant(tenantId, searchKeywords, targetProductId, result.size);
      if (variant) {
        result.productId = variant.productId;
        result.productTitle = variant.productTitle;
        result.variantId = variant.variantId;
        result.variantSku = variant.sku;
        result.unitPrice = variant.price;
        if (!result.size && variant.size) result.size = variant.size;
      }
    }

    // 6. Extract Coupon Code (e.g. "কুপন EID20", "coupon: SUMMER20", "code SAVE100")
    const couponMatch = rawText.match(/(?:কুপন|coupon|promo|code|ভাউচার|voucher)\s*[:ঃ\-]?\s*([A-Za-z0-9_-]{3,20})/i);
    if (couponMatch && couponMatch[1]) {
      result.couponCode = couponMatch[1].toUpperCase();
    }

    return result;
  }

  /**
   * Queries database for matching product and preferred variant
   */
  private async queryProductAndVariant(
    tenantId: string,
    keywords: string[],
    targetProductId?: string | null,
    preferredSize?: string
  ): Promise<{
    productId: string;
    productTitle: string;
    variantId: string;
    sku: string;
    price: number;
    size: string | null;
  } | null> {
    try {
      const pool = await getDbPool();
      const req = pool.request();
      req.input("TenantId", tenantId);

      let sql = `
        EXEC sp_set_session_context @key = N'BypassRLS', @value = 1;

        SELECT TOP 10
          p.Id AS ProductId,
          p.Title AS ProductTitle,
          v.Id AS VariantId,
          v.Sku,
          v.Price,
          v.StockQuantity,
          v.Size
        FROM dbo.Products p
        JOIN dbo.ProductVariants v ON p.Id = v.ProductId
        WHERE p.TenantId = @TenantId
          AND p.IsActive = 1
          AND v.StockQuantity > 0
      `;

      if (targetProductId) {
        req.input("TargetProductId", targetProductId);
        sql += ` AND p.Id = @TargetProductId `;
      } else if (keywords.length > 0) {
        const likeClauses: string[] = [];
        keywords.slice(0, 3).forEach((kw, idx) => {
          const pName = `Kw_${idx}`;
          req.input(pName, `%${kw}%`);
          likeClauses.push(`(p.Title LIKE @${pName} OR v.Sku LIKE @${pName} OR p.Category LIKE @${pName})`);
        });
        sql += ` AND (${likeClauses.join(" OR ")}) `;
      }

      sql += `
        ORDER BY v.StockQuantity DESC;
        EXEC sp_set_session_context @key = N'BypassRLS', @value = NULL;
      `;

      const res = await req.query(sql);
      const rows = res.recordset || [];
      if (rows.length === 0) return null;

      // If user specified preferredSize, prioritize that variant
      if (preferredSize) {
        const matchingSizeRow = rows.find(
          (r) => (r.Size || "").trim().toUpperCase() === preferredSize.trim().toUpperCase()
        );
        if (matchingSizeRow) {
          return {
            productId: matchingSizeRow.ProductId,
            productTitle: matchingSizeRow.ProductTitle,
            variantId: matchingSizeRow.VariantId,
            sku: matchingSizeRow.Sku,
            price: Number(matchingSizeRow.Price || 0),
            size: matchingSizeRow.Size,
          };
        }
      }

      // Default to top available variant
      const top = rows[0];
      return {
        productId: top.ProductId,
        productTitle: top.ProductTitle,
        variantId: top.VariantId,
        sku: top.Sku,
        price: Number(top.Price || 0),
        size: top.Size,
      };
    } catch (err: any) {
      logger.warn("Error finding product variant in conversational checkout", { error: err?.message, tenantId });
      return null;
    }
  }

  /**
   * Finds variant for a known product ID and optional size
   */
  private async findVariantForProduct(tenantId: string, productId: string, preferredSize?: string) {
    return this.queryProductAndVariant(tenantId, [], productId, preferredSize);
  }

  private isConfirmationWord(text: string): boolean {
    const clean = text.toLowerCase().trim();
    const confirmations = [
      "হ্যাঁ", "হ্যা", "হ্যাঁ ভাই", "জি", "জি ভাই", "ji", "yes", "y", "ok", "okay",
      "confirm", "কনফার্ম", "অর্ডার কনফার্ম", "করুন", "দেন", "পাঠান", "পাঠিয়ে দেন",
      "পাঠিয়ে দেন", "হুম", "হুমম", "done", "proceed", "send", "ঠিক আছে", "ঠিক আসে",
      "confirm_order", "✅ অর্ডার কনফার্ম"
    ];
    return confirmations.includes(clean) || clean.includes("confirm_order") || /^হ্যা[ঁ|া]/i.test(clean) || /^yes\b/i.test(clean) || /^confirm\b/i.test(clean);
  }

  private isCancellationWord(text: string): boolean {
    const clean = text.toLowerCase().trim();
    const cancellations = [
      "না", "না ভাই", "no", "cancel", "বাতিল", "বাতিল করুন", "লাগবে না", "দরকার নেই", "বাদ", "বাদ দেন",
      "cancel_order", "❌ বাতিল করুন"
    ];
    return cancellations.includes(clean) || clean.includes("cancel_order") || /^না\b/i.test(clean) || /^cancel\b/i.test(clean);
  }

  private detectOrderIntent(text: string): boolean {
    const lower = text.toLowerCase();
    const intentWords = [
      "অর্ডার", "নেব", "নিব", "নিতে চাই", "কিনব", "পাঠান", "পাঠিয়ে দিন", "পাঠিয়ে দিন",
      "order", "buy", "purchase", "send me", "need this"
    ];
    return intentWords.some((w) => lower.includes(w));
  }

  private isDhakaAddress(text: string): boolean {
    const lower = text.toLowerCase();
    const dhakaMarkers = [
      "ঢাকা", "dhaka", "মিরপুর", "mirpur", "ধানমন্ডি", "dhanmondi", "গুলশান", "gulshan",
      "বনানী", "banani", "উত্তরা", "uttara", "মোহাম্মদপুর", "mohammadpur", "যাত্রাবাড়ী",
      "jatrabari", "বাড্ডা", "badda", "মতিঝিল", "motijheel", "মহাখালী", "mohakhali"
    ];
    return dhakaMarkers.some((m) => lower.includes(m));
  }

  private extractProductKeywords(text: string): string[] {
    const clean = text
      .replace(/[0-9০-৯+,\-।:ঃ?!]/g, " ")
      .replace(/(?:নাম|ঠিকানা|ফোন|মোবাইল|সাইজ|টাকা|দাম|ক্যাশ|অন|ডেলিভারি|আমি|টা|নেব|নিব)/gi, " ")
      .trim();

    return clean
      .split(/\s+/)
      .filter((w) => w.length >= 3 && !["ভাই", "আপু", "হবে", "আছে", "করুন"].includes(w));
  }

  private getSessionKey(tenantId: string, platform: string, customerSenderId: string): string {
    return `checkout:session:${tenantId}:${platform}:${customerSenderId}`;
  }

  private async getSession(key: string): Promise<CheckoutSession | null> {
    try {
      const redis = getRedisClient();
      const raw = await redis.get(key);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }

  private async saveSession(key: string, session: CheckoutSession): Promise<void> {
    try {
      const redis = getRedisClient();
      await redis.set(key, JSON.stringify(session), "EX", this.SESSION_TTL_SECONDS);
    } catch (err: any) {
      logger.warn("Failed to persist checkout session to Redis", { error: err?.message, key });
    }
  }

  private async clearSession(key: string): Promise<void> {
    try {
      const redis = getRedisClient();
      await redis.del(key);
    } catch (err: any) {
      logger.warn("Failed to delete checkout session from Redis", { error: err?.message, key });
    }
  }
}

export const conversationalCheckoutService = new ConversationalCheckoutService();
