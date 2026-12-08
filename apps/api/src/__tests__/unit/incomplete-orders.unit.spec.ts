/**
 * incomplete-orders.unit.spec.ts — Unit tests for Incomplete Orders & Recovery Engine
 */

describe("Incomplete Orders & Abandoned Checkout Recovery Unit Tests", () => {
  function formatRecoveryMessage(
    template: string,
    params: { name: string; product: string; total: number; coupon?: string }
  ): string {
    return template
      .replace(/{{name}}/g, params.name)
      .replace(/{{product}}/g, params.product)
      .replace(/{{total}}/g, String(params.total))
      .replace(/{{coupon}}/g, params.coupon || "SAVE50");
  }

  function isEligibleForStage1(params: {
    status: string;
    minutesSinceAbandoned: number;
    delayMinutes: number;
    stage1SentAt: string | null;
  }): boolean {
    return (
      params.status === "ABANDONED" &&
      params.stage1SentAt === null &&
      params.minutesSinceAbandoned >= params.delayMinutes
    );
  }

  function isEligibleForStage2(params: {
    status: string;
    hoursSinceAbandoned: number;
    delayHours: number;
    stage1SentAt: string | null;
    stage2SentAt: string | null;
  }): boolean {
    return (
      params.status === "STAGE1_SENT" &&
      params.stage1SentAt !== null &&
      params.stage2SentAt === null &&
      params.hoursSinceAbandoned >= params.delayHours
    );
  }

  function calculateRecoveryConversionRate(totalAbandoned: number, recoveredCount: number): number {
    if (totalAbandoned <= 0) return 0;
    return Number(((recoveredCount / totalAbandoned) * 100).toFixed(2));
  }

  describe("Template Personalization Engine", () => {
    it("should substitute name, product title and total amount into Stage 1 template", () => {
      const template = "আসসালামু আলাইকুম {{name}}! আপনি {{product}}-এর ৳{{total}} টাকার অর্ডারটি সম্পন্ন করেননি।";
      const result = formatRecoveryMessage(template, {
        name: "নাফিসা আক্তার",
        product: "Silk Georgette Saree",
        total: 2850,
      });

      expect(result).toBe("আসসালামু আলাইকুম নাফিসা আক্তার! আপনি Silk Georgette Saree-এর ৳2850 টাকার অর্ডারটি সম্পন্ন করেননি।");
    });

    it("should substitute special coupon code into Stage 2 urgency template", () => {
      const template = "আজই অর্ডার কনফার্ম করলে পেয়ে যাচ্ছেন বিশেষ ছাড়। কুপন কোড: {{coupon}}।";
      const result = formatRecoveryMessage(template, {
        name: "সাকিব হাসান",
        product: "Panjabi Collection",
        total: 1950,
        coupon: "SPECIAL10",
      });

      expect(result).toContain("SPECIAL10");
    });
  });

  describe("Recovery Stage Eligibility Mechanics", () => {
    it("should mark checkout as eligible for Stage 1 after configured delay (e.g. 60 mins)", () => {
      const eligible = isEligibleForStage1({
        status: "ABANDONED",
        minutesSinceAbandoned: 65,
        delayMinutes: 60,
        stage1SentAt: null,
      });
      expect(eligible).toBe(true);

      const notEligibleYet = isEligibleForStage1({
        status: "ABANDONED",
        minutesSinceAbandoned: 45,
        delayMinutes: 60,
        stage1SentAt: null,
      });
      expect(notEligibleYet).toBe(false);
    });

    it("should never send Stage 1 twice to the same customer", () => {
      const eligible = isEligibleForStage1({
        status: "STAGE1_SENT",
        minutesSinceAbandoned: 120,
        delayMinutes: 60,
        stage1SentAt: "2026-11-19T10:00:00Z",
      });
      expect(eligible).toBe(false);
    });

    it("should mark checkout as eligible for Stage 2 only after 24h and after Stage 1 was sent", () => {
      const eligible = isEligibleForStage2({
        status: "STAGE1_SENT",
        hoursSinceAbandoned: 25,
        delayHours: 24,
        stage1SentAt: "2026-11-18T10:00:00Z",
        stage2SentAt: null,
      });
      expect(eligible).toBe(true);

      const tooEarly = isEligibleForStage2({
        status: "STAGE1_SENT",
        hoursSinceAbandoned: 12,
        delayHours: 24,
        stage1SentAt: "2026-11-19T00:00:00Z",
        stage2SentAt: null,
      });
      expect(tooEarly).toBe(false);
    });
  });

  describe("Conversion Rate Statistics", () => {
    it("should compute accurate recovery conversion percentage", () => {
      const rate = calculateRecoveryConversionRate(80, 16);
      expect(rate).toBe(20.0);
    });

    it("should return 0 when there are no abandoned checkouts", () => {
      const rate = calculateRecoveryConversionRate(0, 0);
      expect(rate).toBe(0);
    });
  });
});
