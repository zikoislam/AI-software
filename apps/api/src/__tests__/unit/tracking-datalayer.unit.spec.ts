import { trackingService } from "../../modules/tracking/tracking.service";

describe("Data Layer & Tracking Service Unit Tests", () => {
  it("should generate standard GTM & Meta Pixel script snippet", () => {
    const settings = {
      GtmContainerId: "GTM-ABC1234",
      MetaPixelId: "9876543210",
      Ga4MeasurementId: "G-XYZ999",
    };

    const snippet = trackingService.generateSnippet(settings);
    expect(snippet).toContain("window.dataLayer = window.dataLayer || []");
    expect(snippet).toContain("GTM-ABC1234");
    expect(snippet).toContain("9876543210");
    expect(snippet).toContain("fcommerceDataLayerPush");
  });

  it("should normalize and hash phone numbers for Meta Enhanced Conversions", () => {
    const norm1 = (trackingService as any).normalizePhone("01712345678");
    expect(norm1).toBe("+8801712345678");

    const norm2 = (trackingService as any).normalizePhone("+8801812345678");
    expect(norm2).toBe("+8801812345678");

    const hash = (trackingService as any).hashSha256(norm1);
    expect(hash).toBeDefined();
    expect(hash?.length).toBe(64); // SHA-256 output length
  });
});
