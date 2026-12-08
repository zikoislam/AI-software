import { conversationalCheckoutService } from "../../modules/meta/conversational-checkout.service";

describe("ConversationalCheckoutService Unit Tests", () => {
  it("should detect order intent and parse phone, name, address, size from Bengali message", async () => {
    const rawMessage = "আমি পাঞ্জাবি সাইজ XL টা নেব। নাম: রাকিব, ফোন: 01712345678, ঠিকানা: মিরপুর ১০, ঢাকা";
    
    // Test entity parser
    const parsed = await (conversationalCheckoutService as any).parseEntities(
      rawMessage,
      "dummy-tenant",
      null,
      null
    );

    expect(parsed.phone).toBe("+8801712345678");
    expect(parsed.customerName).toBe("রাকিব");
    expect(parsed.size).toBe("XL");
    expect(parsed.address).toContain("মিরপুর");
  });

  it("should normalize Bengali numerals in phone number", async () => {
    const rawMessage = "নাম: তামিম, ফোন: ০১৭১১২২৩৩৪৪, ঠিকানা: ধানমন্ডি ২৭, ঢাকা";
    
    const parsed = await (conversationalCheckoutService as any).parseEntities(
      rawMessage,
      "dummy-tenant",
      null,
      null
    );

    expect(parsed.phone).toBe("+8801711223344");
    expect(parsed.customerName).toBe("তামিম");
    expect(parsed.address).toContain("ধানমন্ডি");
  });

  it("should flag invalid or incomplete phone number", async () => {
    const rawMessage = "নাম: তামিম, ফোন: 0171234, ঠিকানা: উত্তরা, ঢাকা";
    
    const parsed = await (conversationalCheckoutService as any).parseEntities(
      rawMessage,
      "dummy-tenant",
      null,
      null
    );

    expect(parsed.isInvalidPhone).toBe(true);
  });

  it("should recognize affirmative confirmation words", () => {
    const isYes = (conversationalCheckoutService as any).isConfirmationWord;
    expect(isYes("হ্যাঁ")).toBe(true);
    expect(isYes("হ্যাঁ ভাই")).toBe(true);
    expect(isYes("ji")).toBe(true);
    expect(isYes("yes")).toBe(true);
    expect(isYes("confirm")).toBe(true);
    expect(isYes("কনফার্ম")).toBe(true);
    expect(isYes("ঠিক আছে")).toBe(true);
    expect(isYes("না")).toBe(false);
  });

  it("should recognize cancellation words", () => {
    const isNo = (conversationalCheckoutService as any).isCancellationWord;
    expect(isNo("না")).toBe(true);
    expect(isNo("cancel")).toBe(true);
    expect(isNo("বাতিল")).toBe(true);
    expect(isNo("লাগবে না")).toBe(true);
    expect(isNo("হ্যাঁ")).toBe(false);
  });
});
