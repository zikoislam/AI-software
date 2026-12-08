/**
 * reviews.unit.spec.ts — Unit tests for Rating & Review Engine
 */

describe("Rating & Review Engine Unit Tests", () => {
  function evaluateReviewApprovalStatus(rating: number, autoApproveGte: number): "APPROVED" | "PENDING" {
    return rating >= autoApproveGte ? "APPROVED" : "PENDING";
  }

  function calculateAverageRating(ratings: number[]): number {
    if (!ratings.length) return 0;
    const sum = ratings.reduce((a, b) => a + b, 0);
    return Number((sum / ratings.length).toFixed(1));
  }

  function parseRatingFromChatMessage(text: string): { rating: number | null; feedback: string } {
    const clean = text.trim();
    // Normalize Bengali numerals to English
    const normalized = clean.replace(/[০-৯]/g, (d) => String("০১২৩৪৫৬৭৮৯".indexOf(d)));
    const match = normalized.match(/\b([1-5])\b/);
    if (!match) {
      return { rating: null, feedback: clean };
    }
    const rating = parseInt(match[1], 10);
    const feedback = clean.replace(match[0], "").replace(/^[\s\-:,]+/, "").trim();
    return { rating, feedback };
  }

  function formatReviewPrompt(template: string, name: string, orderNumber: string): string {
    return template.replace(/{{name}}/g, name).replace(/{{orderNumber}}/g, orderNumber);
  }

  describe("Auto-Approval Moderation Logic", () => {
    it("should auto-approve 4 and 5 star positive reviews", () => {
      expect(evaluateReviewApprovalStatus(5, 4)).toBe("APPROVED");
      expect(evaluateReviewApprovalStatus(4, 4)).toBe("APPROVED");
    });

    it("should mark negative and neutral reviews (1-3 stars) as PENDING for merchant review", () => {
      expect(evaluateReviewApprovalStatus(3, 4)).toBe("PENDING");
      expect(evaluateReviewApprovalStatus(2, 4)).toBe("PENDING");
      expect(evaluateReviewApprovalStatus(1, 4)).toBe("PENDING");
    });
  });

  describe("Average Rating Calculation", () => {
    it("should compute accurate average rating with 1 decimal precision", () => {
      const avg = calculateAverageRating([5, 5, 4, 5, 4, 3]); // sum = 26, avg = 4.333
      expect(avg).toBe(4.3);
    });

    it("should return 0 when there are no reviews", () => {
      expect(calculateAverageRating([])).toBe(0);
    });
  });

  describe("Chat Rating Parser", () => {
    it("should extract standalone numeric rating from customer reply", () => {
      const parsed = parseRatingFromChatMessage("5");
      expect(parsed.rating).toBe(5);
    });

    it("should parse Bengali digits (e.g. ৫) and extract feedback text", () => {
      const parsed = parseRatingFromChatMessage("৫ - প্রোডাক্টের কোয়ালিটি অনেক ভালো ছিল");
      expect(parsed.rating).toBe(5);
      expect(parsed.feedback).toContain("প্রোডাক্টের কোয়ালিটি");
    });

    it("should extract rating mixed with English prose", () => {
      const parsed = parseRatingFromChatMessage("4 stars, delivery was fast!");
      expect(parsed.rating).toBe(4);
      expect(parsed.feedback).toContain("stars, delivery was fast!");
    });
  });

  describe("Review Prompt Formatting", () => {
    it("should substitute name and orderNumber into Bengali prompt", () => {
      const template = "আসসালামু আলাইকুম {{name}}! আপনার অর্ডার #{{orderNumber}} কেমন লেগেছে?";
      const prompt = formatReviewPrompt(template, "মাহমুদ হাসান", "ORD-1082");
      expect(prompt).toBe("আসসালামু আলাইকুম মাহমুদ হাসান! আপনার অর্ডার #ORD-1082 কেমন লেগেছে?");
    });
  });
});
