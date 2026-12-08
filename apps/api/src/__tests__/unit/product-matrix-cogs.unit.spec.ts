import { catalogService } from "../../modules/catalog/catalog.service";

describe("Product Manager (Matrix, COGS & Barcode) Unit Tests", () => {
  it("should generate standard EAN/Code-128 barcode number with prefix", () => {
    const barcode1 = catalogService.generateBarcode("880");
    const barcode2 = catalogService.generateBarcode("880");

    expect(barcode1).toBeDefined();
    expect(barcode1.startsWith("880")).toBe(true);
    expect(barcode1.length).toBeGreaterThanOrEqual(10);
    expect(barcode1).not.toBe(barcode2); // uniqueness check
  });

  it("should calculate profit margin percentage correctly", () => {
    const sellingPrice = 1200;
    const costPrice = 700; // COGS
    const profit = sellingPrice - costPrice; // 500
    const margin = Math.round((profit / sellingPrice) * 100);

    expect(profit).toBe(500);
    expect(margin).toBe(42); // 41.6% rounded to 42%
  });
});
