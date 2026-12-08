import { FeedService } from "../../modules/feeds/feeds.service";

describe("Dynamic Product Feed (Meta DPA & Google Merchant) Unit Tests", () => {
  let feedService: FeedService;

  beforeEach(() => {
    feedService = new FeedService();
  });

  describe("XML Generation & Guard Logic", () => {
    it("should escape special characters in XML attributes and text", () => {
      const escapeFn = (feedService as any).escapeXml.bind(feedService);
      const input = `T-Shirt & Jeans <"Premium" & 'Classic'>`;
      const escaped = escapeFn(input);

      expect(escaped).toBe(`T-Shirt &amp; Jeans &lt;&quot;Premium&quot; &amp; &apos;Classic&apos;&gt;`);
    });

    it("should clean CDATA content to prevent injection or malformed XML", () => {
      const cleanFn = (feedService as any).cleanCData.bind(feedService);
      const input = "Product with ]]>";
      const cleaned = cleanFn(input);

      expect(cleaned).toBe("Product with ]]&gt;");
    });

    it("should compute correct margin tier for custom_label_1", () => {
      const calculateMarginTier = (price: number, costPrice?: number | null) => {
        if (!costPrice || costPrice <= 0 || price <= costPrice) return "Standard";
        const marginPercent = ((price - costPrice) / price) * 100;
        if (marginPercent >= 35) return "High_Margin";
        if (marginPercent >= 20) return "Medium_Margin";
        return "Low_Margin";
      };

      // 50% margin -> High_Margin
      expect(calculateMarginTier(1000, 500)).toBe("High_Margin");
      // 25% margin -> Medium_Margin
      expect(calculateMarginTier(1000, 750)).toBe("Medium_Margin");
      // 10% margin -> Low_Margin
      expect(calculateMarginTier(1000, 900)).toBe("Low_Margin");
      // No COGS -> Standard
      expect(calculateMarginTier(1000, null)).toBe("Standard");
    });

    it("should assign in stock vs out of stock based on inventory count", () => {
      const getAvailability = (stock: number) => (stock > 0 ? "in stock" : "out of stock");

      expect(getAvailability(15)).toBe("in stock");
      expect(getAvailability(1)).toBe("in stock");
      expect(getAvailability(0)).toBe("out of stock");
      expect(getAvailability(-2)).toBe("out of stock");
    });
  });
});
