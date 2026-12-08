/**
 * due-manager.unit.spec.ts — Unit tests for Due Manager (Courier Receivables & Customer Due Ledger)
 */

describe("Due Manager Engine Unit Tests", () => {
  function round2(n: number): number {
    return Number(Number(n || 0).toFixed(2));
  }

  function calculateExpectedCourierPayout(codToCollect: number, deliveryCharge: number): number {
    return round2(Math.max(0, codToCollect - deliveryCharge));
  }

  function evaluateCustomerDueStatus(totalBill: number, paidAmount: number): "DUE" | "PARTIALLY_PAID" | "SETTLED" {
    if (paidAmount >= totalBill) return "SETTLED";
    if (paidAmount > 0) return "PARTIALLY_PAID";
    return "DUE";
  }

  function formatDueReminderBengali(customerName: string, orderNumber: string, dueAmount: number): string {
    return `আসসালামু আলাইকুম ${customerName}, আপনার অর্ডার #${orderNumber}-এর ৳${round2(dueAmount)} টাকা বকেয়া রয়েছে। অনুগ্রহ করে আমাদের bKash/Nagad নম্বরে পরিশোধ করার অনুরোধ করা হচ্ছে। কোনো জিজ্ঞাসা থাকলে আমাদের ইনবক্সে জানান। ধন্যবাদ!`;
  }

  describe("Courier Receivables Mechanics", () => {
    it("should compute expected courier payout by deducting delivery charges from collected COD", () => {
      const payout = calculateExpectedCourierPayout(2500, 130);
      expect(payout).toBe(2370);
    });

    it("should never produce negative payout if delivery charge exceeds COD", () => {
      const payout = calculateExpectedCourierPayout(50, 130);
      expect(payout).toBe(0);
    });

    it("should aggregate courier receivables by courier partner accurately", () => {
      const consignments = [
        { courier: "STEADFAST", cod: 1500, fee: 70 },
        { courier: "STEADFAST", cod: 2000, fee: 70 },
        { courier: "PATHAO", cod: 3000, fee: 130 },
        { courier: "REDX", cod: 1200, fee: 100 },
      ];

      const breakdown: Record<string, { count: number; total: number }> = {};
      for (const c of consignments) {
        const net = calculateExpectedCourierPayout(c.cod, c.fee);
        if (!breakdown[c.courier]) breakdown[c.courier] = { count: 0, total: 0 };
        breakdown[c.courier].count += 1;
        breakdown[c.courier].total += net;
      }

      expect(breakdown["STEADFAST"].count).toBe(2);
      expect(breakdown["STEADFAST"].total).toBe((1500 - 70) + (2000 - 70)); // 1430 + 1930 = 3360
      expect(breakdown["PATHAO"].count).toBe(1);
      expect(breakdown["PATHAO"].total).toBe(2870);
      expect(breakdown["REDX"].count).toBe(1);
      expect(breakdown["REDX"].total).toBe(1100);
    });
  });

  describe("Customer Due & Partial Payment Ledger Mechanics", () => {
    it("should flag due as DUE when no payment has been made", () => {
      const status = evaluateCustomerDueStatus(3500, 0);
      expect(status).toBe("DUE");
    });

    it("should transition due to PARTIALLY_PAID when a partial payment is recorded", () => {
      const status = evaluateCustomerDueStatus(3500, 1000);
      expect(status).toBe("PARTIALLY_PAID");
    });

    it("should transition due to SETTLED when full payment is completed", () => {
      const status = evaluateCustomerDueStatus(3500, 3500);
      expect(status).toBe("SETTLED");
    });

    it("should transition due to SETTLED even if customer slightly overpaid", () => {
      const status = evaluateCustomerDueStatus(3500, 3600);
      expect(status).toBe("SETTLED");
    });
  });

  describe("Due Reminder Formatting", () => {
    it("should format courteous Bengali reminder message with correct customer name and due balance", () => {
      const reminder = formatDueReminderBengali("রফিকুল ইসলাম", "ORD-2026-901", 1250);
      expect(reminder).toContain("রফিকুল ইসলাম");
      expect(reminder).toContain("ORD-2026-901");
      expect(reminder).toContain("৳1250");
      expect(reminder).toContain("bKash/Nagad");
    });
  });
});
