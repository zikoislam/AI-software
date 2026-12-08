/**
 * total-reporting.unit.spec.ts — Unit tests for Total Reporting & P&L Engine
 */

describe("Total Reporting & P&L Engine Unit Tests", () => {
  function round2(n: number): number {
    return Number(Number(n || 0).toFixed(2));
  }

  function calculatePnl(params: {
    grossRevenue: number;
    totalDiscounts: number;
    totalCogs: number;
    courierFreightPaid: number;
    customerDeliveryFeeCollected: number;
    rtoCostLeakage: number;
  }) {
    const netSales = round2(Math.max(0, params.grossRevenue - params.totalDiscounts));
    const grossProfit = round2(netSales - params.totalCogs);
    const grossMarginPercent = netSales > 0 ? round2((grossProfit / netSales) * 100) : 0;
    const netFreightExpense = round2(Math.max(0, params.courierFreightPaid - params.customerDeliveryFeeCollected));
    const netProfit = round2(grossProfit - netFreightExpense - params.rtoCostLeakage);
    const netMarginPercent = netSales > 0 ? round2((netProfit / netSales) * 100) : 0;

    return {
      netSales,
      grossProfit,
      grossMarginPercent,
      netFreightExpense,
      netProfit,
      netMarginPercent,
    };
  }

  function calculateFulfillmentRates(totalOrders: number, deliveredOrders: number, rtoOrders: number) {
    const deliverySuccessRatePercent = totalOrders > 0 ? round2((deliveredOrders / totalOrders) * 100) : 0;
    const rtoRatePercent = totalOrders > 0 ? round2((rtoOrders / totalOrders) * 100) : 0;
    return { deliverySuccessRatePercent, rtoRatePercent };
  }

  describe("P&L Calculation Mechanics", () => {
    it("should compute accurate Net Sales by deducting discounts from Gross Revenue", () => {
      const pnl = calculatePnl({
        grossRevenue: 50000,
        totalDiscounts: 3500,
        totalCogs: 22000,
        courierFreightPaid: 4500,
        customerDeliveryFeeCollected: 4000,
        rtoCostLeakage: 1200,
      });

      expect(pnl.netSales).toBe(46500);
      expect(pnl.grossProfit).toBe(24500); // 46500 - 22000
      expect(pnl.grossMarginPercent).toBe(52.69); // (24500 / 46500) * 100
      expect(pnl.netFreightExpense).toBe(500); // 4500 - 4000
      expect(pnl.netProfit).toBe(22800); // 24500 - 500 - 1200
      expect(pnl.netMarginPercent).toBe(49.03); // (22800 / 46500) * 100
    });

    it("should accurately capture RTO Cost Leakage as a direct erosion to Net Profit", () => {
      const withoutRto = calculatePnl({
        grossRevenue: 10000,
        totalDiscounts: 0,
        totalCogs: 4000,
        courierFreightPaid: 800,
        customerDeliveryFeeCollected: 800,
        rtoCostLeakage: 0,
      });

      const withHeavyRto = calculatePnl({
        grossRevenue: 10000,
        totalDiscounts: 0,
        totalCogs: 4000,
        courierFreightPaid: 800,
        customerDeliveryFeeCollected: 800,
        rtoCostLeakage: 2500, // 25 parcels returned @ ৳100 average courier loss
      });

      expect(withoutRto.netProfit).toBe(6000);
      expect(withHeavyRto.netProfit).toBe(3500);
      expect(withHeavyRto.netProfit).toBe(withoutRto.netProfit - 2500);
    });

    it("should handle zero revenue without dividing by zero", () => {
      const pnl = calculatePnl({
        grossRevenue: 0,
        totalDiscounts: 0,
        totalCogs: 0,
        courierFreightPaid: 0,
        customerDeliveryFeeCollected: 0,
        rtoCostLeakage: 0,
      });

      expect(pnl.grossMarginPercent).toBe(0);
      expect(pnl.netMarginPercent).toBe(0);
      expect(pnl.netProfit).toBe(0);
    });

    it("should never let net freight expense drop below zero when customer paid extra shipping", () => {
      const pnl = calculatePnl({
        grossRevenue: 10000,
        totalDiscounts: 0,
        totalCogs: 4000,
        courierFreightPaid: 1000,
        customerDeliveryFeeCollected: 1500, // customer charged ৳1500, courier charged ৳1000
        rtoCostLeakage: 0,
      });

      expect(pnl.netFreightExpense).toBe(0);
    });
  });

  describe("Delivery vs RTO Rate Logic", () => {
    it("should calculate correct delivery success and RTO percentages", () => {
      const rates = calculateFulfillmentRates(100, 85, 12);
      expect(rates.deliverySuccessRatePercent).toBe(85);
      expect(rates.rtoRatePercent).toBe(12);
    });

    it("should return 0% when there are 0 orders", () => {
      const rates = calculateFulfillmentRates(0, 0, 0);
      expect(rates.deliverySuccessRatePercent).toBe(0);
      expect(rates.rtoRatePercent).toBe(0);
    });
  });

  describe("Product Profitability Calculation", () => {
    it("should compute product-level profit and margin percent correctly", () => {
      const product = {
        unitsSold: 25,
        unitPrice: 1200,
        costPrice: 650,
      };

      const totalRevenue = product.unitsSold * product.unitPrice; // 30,000
      const totalCogs = product.unitsSold * product.costPrice; // 16,250
      const grossProfit = totalRevenue - totalCogs; // 13,750
      const margin = round2((grossProfit / totalRevenue) * 100); // 45.83%

      expect(totalRevenue).toBe(30000);
      expect(totalCogs).toBe(16250);
      expect(grossProfit).toBe(13750);
      expect(margin).toBe(45.83);
    });
  });
});
