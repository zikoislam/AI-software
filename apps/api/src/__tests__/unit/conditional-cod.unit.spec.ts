import { ConditionalCodService } from "../../modules/risk/conditional-cod.service";
import { RiskEvaluationResult } from "../../modules/risk/risk-score.service";

describe("Fake Order Solution & Conditional COD Unit Tests", () => {
  let codService: ConditionalCodService;

  beforeEach(() => {
    codService = new ConditionalCodService();
  });

  const mockSettings = {
    isConditionalCodEnabled: true,
    lockCodOnRtoCount: 1,
    lockCodOnRiskScore: 60,
    lockCodOnHighOrderValue: 5000,
    advanceChargeInsideDhaka: 70,
    advanceChargeOutsideDhaka: 130,
    bkashMerchantNumber: "01711223344",
    nagadMerchantNumber: "01811223344",
    autoSendAdvancePaymentPrompt: true,
    advancePromptTemplate: null,
  };

  it("should lock COD if customer has past RTO parcels", async () => {
    jest.spyOn(codService, "getSettings").mockResolvedValue(mockSettings);

    const mockRisk: RiskEvaluationResult = {
      phone: "+8801712345678",
      totalOrders: 3,
      successfulDeliveries: 1,
      cancelledOrders: 0,
      rtoCount: 2, // Has returned parcels
      riskScore: 50,
      riskTier: "MEDIUM_RISK",
      recommendedAction: "REQUIRE_OTP_VERIFICATION",
      isBlacklisted: false,
    };

    const result = await codService.evaluateOrderCodStatus("test-tenant", {
      subtotal: 1200,
      deliveryZone: "OUTSIDE_DHAKA",
      risk: mockRisk,
      advancePaid: 0,
    });

    expect(result.isCodLocked).toBe(true);
    expect(result.advanceRequired).toBe(130);
    expect(result.paymentStatus).toBe("REQUIRED");
    expect(result.lockReason).toContain("RTO");
  });

  it("should lock COD if customer has high risk score (>= 60)", async () => {
    jest.spyOn(codService, "getSettings").mockResolvedValue(mockSettings);

    const mockRisk: RiskEvaluationResult = {
      phone: "+8801712345678",
      totalOrders: 1,
      successfulDeliveries: 0,
      cancelledOrders: 2,
      rtoCount: 0,
      riskScore: 75, // High risk
      riskTier: "HIGH_RISK",
      recommendedAction: "REQUIRE_MANUAL_CALL",
      isBlacklisted: false,
    };

    const result = await codService.evaluateOrderCodStatus("test-tenant", {
      subtotal: 1500,
      deliveryZone: "INSIDE_DHAKA",
      risk: mockRisk,
      advancePaid: 0,
    });

    expect(result.isCodLocked).toBe(true);
    expect(result.advanceRequired).toBe(70);
    expect(result.paymentStatus).toBe("REQUIRED");
  });

  it("should lock COD if order value exceeds threshold (>= ৳5000)", async () => {
    jest.spyOn(codService, "getSettings").mockResolvedValue(mockSettings);

    const safeRisk: RiskEvaluationResult = {
      phone: "+8801712345678",
      totalOrders: 5,
      successfulDeliveries: 5,
      cancelledOrders: 0,
      rtoCount: 0,
      riskScore: 0,
      riskTier: "LOW_RISK",
      recommendedAction: "ALLOW_AUTO_DISPATCH",
      isBlacklisted: false,
    };

    const result = await codService.evaluateOrderCodStatus("test-tenant", {
      subtotal: 6500, // High order value
      deliveryZone: "OUTSIDE_DHAKA",
      risk: safeRisk,
      advancePaid: 0,
    });

    expect(result.isCodLocked).toBe(true);
    expect(result.advanceRequired).toBe(130);
    expect(result.paymentStatus).toBe("REQUIRED");
  });

  it("should allow COD without lock if customer pays advance courier charge upfront", async () => {
    jest.spyOn(codService, "getSettings").mockResolvedValue(mockSettings);

    const mockRisk: RiskEvaluationResult = {
      phone: "+8801712345678",
      totalOrders: 2,
      successfulDeliveries: 0,
      cancelledOrders: 0,
      rtoCount: 2,
      riskScore: 60,
      riskTier: "HIGH_RISK",
      recommendedAction: "REQUIRE_MANUAL_CALL",
      isBlacklisted: false,
    };

    const result = await codService.evaluateOrderCodStatus("test-tenant", {
      subtotal: 1200,
      deliveryZone: "INSIDE_DHAKA",
      risk: mockRisk,
      advancePaid: 70, // Advance courier charge already paid!
    });

    expect(result.isCodLocked).toBe(false);
    expect(result.paymentStatus).toBe("PAID");
  });

  it("should format advance payment prompt with merchant bKash and Nagad numbers", () => {
    const formatted = codService.formatPaymentPrompt(mockSettings, {
      orderNumber: "ORD-9988",
      customerName: "Mahmud Hasan",
      advanceRequired: 130,
    });

    expect(formatted).toContain("Mahmud Hasan");
    expect(formatted).toContain("ORD-9988");
    expect(formatted).toContain("130");
    expect(formatted).toContain("01711223344");
    expect(formatted).toContain("01811223344");
  });
});
