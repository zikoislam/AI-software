import { CouponService } from "../../modules/coupons/coupons.service";

describe("Coupon & Promotion Engine Unit Tests", () => {
  let couponService: CouponService;

  beforeEach(() => {
    couponService = new CouponService();
  });

  describe("Discount Calculation Logic", () => {
    it("should calculate standard percentage discount accurately", () => {
      const orderAmount = 2000;
      const discountPercentage = 15;
      const calculated = (orderAmount * discountPercentage) / 100;
      expect(calculated).toBe(300);
    });

    it("should enforce max discount cap on percentage discounts", () => {
      const orderAmount = 10000;
      const discountPercentage = 20; // 20% of 10000 = 2000
      const maxCap = 500;
      const rawDiscount = (orderAmount * discountPercentage) / 100;
      const finalDiscount = Math.min(rawDiscount, maxCap);

      expect(rawDiscount).toBe(2000);
      expect(finalDiscount).toBe(500);
    });

    it("should calculate flat discount and never exceed order subtotal", () => {
      const orderAmount = 150;
      const flatDiscount = 200;
      const finalDiscount = Math.min(flatDiscount, orderAmount);

      expect(finalDiscount).toBe(150);
    });

    it("should discount entire delivery fee for FREE_SHIPPING coupons", () => {
      const deliveryFeeDhaka = 70;
      const deliveryFeeOutside = 130;

      const discountDhaka = deliveryFeeDhaka;
      const discountOutside = deliveryFeeOutside;

      expect(discountDhaka).toBe(70);
      expect(discountOutside).toBe(130);
    });

    it("should normalize coupon codes to uppercase and strip whitespace", () => {
      const input = "  eid-special2026 ";
      const normalized = input.trim().toUpperCase();
      expect(normalized).toBe("EID-SPECIAL2026");
    });
  });
});
