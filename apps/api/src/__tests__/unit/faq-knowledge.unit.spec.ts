import { productMatcherService } from "../../modules/meta/product-matcher.service";

describe("Business FAQs & Store Knowledge Base Unit Tests", () => {
  const sampleKnowledgeBase = {
    deliveryPolicy: "ঢাকা সিটিতে ২-৩ দিন এবং ঢাকার বাইরে ৩-৫ কার্যদিবসের মধ্যে ডেলিভারি সম্পন্ন হয়।",
    returnPolicy: "ডেলিভারি ম্যানের সামনে প্রোডাক্ট চেক করে দেখে রিসিভ করতে পারবেন। কোনো সমস্যা হলে সাথে সাথে রিটার্ন করতে পারবেন।",
    storeAddress: "আমাদের শোরুম: শপ নং ৪২, ৩য় তলা, বসুন্ধরা সিটি શপিং মল, পান্থপথ, ঢাকা।",
    customFaqs: [
      {
        question: "ডেলিভারি চার্জ কত?",
        answer: "ঢাকার ভেতরে ডেলিভারি চার্জ ৬০ টাকা এবং ঢাকার বাইরে ১২০ টাকা।",
        keywords: ["ডেলিভারি চার্জ", "চার্জ কত", "delivery charge"],
      },
      {
        question: "সাইজ চার্ট আছে?",
        answer: "আমাদের সাইজ চার্ট: M=38, L=40, XL=42, XXL=44।",
        keywords: ["সাইজ চার্ট", "size chart", "মাপ"],
      },
    ],
    aiTone: "FRIENDLY",
  };

  it("should match delivery timeline query and format with friendly tone", () => {
    const reply1 = (productMatcherService as any).matchFaqOrPolicy(
      "অর্ডার করলে কবে পাব?",
      sampleKnowledgeBase
    );
    expect(reply1).not.toBeNull();
    expect(reply1).toContain("প্রিয় ভাইয়া/আপু");
    expect(reply1).toContain("ঢাকা সিটিতে ২-৩ দিন");

    const reply2 = (productMatcherService as any).matchFaqOrPolicy(
      "delivery hote koto din lagbe?",
      sampleKnowledgeBase
    );
    expect(reply2).not.toBeNull();
    expect(reply2).toContain("ঢাকার বাইরে ৩-৫ কার্যদিবস");
  });

  it("should match return & exchange policy queries", () => {
    const reply1 = (productMatcherService as any).matchFaqOrPolicy(
      "প্রোডাক্ট কি চেক করে দেখে নেওয়া যাবে?",
      sampleKnowledgeBase
    );
    expect(reply1).not.toBeNull();
    expect(reply1).toContain("ডেলিভারি ম্যানের সামনে প্রোডাক্ট চেক করে দেখে");

    const reply2 = (productMatcherService as any).matchFaqOrPolicy(
      "আপনাদের রিটার্ন পলিসি কি?",
      sampleKnowledgeBase
    );
    expect(reply2).not.toBeNull();
    expect(reply2).toContain("রিটার্ন করতে পারবেন");
  });

  it("should match showroom & store address queries", () => {
    const reply1 = (productMatcherService as any).matchFaqOrPolicy(
      "আপনাদের শোরুম কোথায়?",
      sampleKnowledgeBase
    );
    expect(reply1).not.toBeNull();
    expect(reply1).toContain("বসুন্ধরা সিটি");

    const reply2 = (productMatcherService as any).matchFaqOrPolicy(
      "dokaner thikana bolen",
      sampleKnowledgeBase
    );
    expect(reply2).not.toBeNull();
    expect(reply2).toContain("শপ নং ৪২");
  });

  it("should match merchant's custom trained FAQs via keyword or question", () => {
    const reply1 = (productMatcherService as any).matchFaqOrPolicy(
      "ঢাকার বাইরে ডেলিভারি চার্জ কত?",
      sampleKnowledgeBase
    );
    expect(reply1).not.toBeNull();
    expect(reply1).toContain("ঢাকার বাইরে ১২০ টাকা");

    const reply2 = (productMatcherService as any).matchFaqOrPolicy(
      "size chart dekhbo",
      sampleKnowledgeBase
    );
    expect(reply2).not.toBeNull();
    expect(reply2).toContain("M=38, L=40, XL=42");
  });

  it("should adapt response tone according to aiTone setting (FRIENDLY, PROFESSIONAL, DIRECT)", () => {
    const friendlyReply = (productMatcherService as any).formatWithTone(
      "আমরা ক্যাশ অন ডেলিভারি দেই।",
      "FRIENDLY"
    );
    expect(friendlyReply).toBe("প্রিয় ভাইয়া/আপু, আমরা ক্যাশ অন ডেলিভারি দেই।");

    const professionalReply = (productMatcherService as any).formatWithTone(
      "আমরা ক্যাশ অন ডেলিভারি দেই।",
      "PROFESSIONAL"
    );
    expect(professionalReply).toBe("সম্মানিত গ্রাহক, আমরা ক্যাশ অন ডেলিভারি দেই।");

    const directReply = (productMatcherService as any).formatWithTone(
      "আমরা ক্যাশ অন ডেলিভারি দেই।",
      "DIRECT"
    );
    expect(directReply).toBe("আমরা ক্যাশ অন ডেলিভারি দেই।");
  });

  it("should return null for queries that are not FAQs or policies", () => {
    const reply = (productMatcherService as any).matchFaqOrPolicy(
      "পাঞ্জাবির দাম কত?",
      sampleKnowledgeBase
    );
    // Price inquiries should not match general policy FAQ, so catalog matcher handles them
    expect(reply).toBeNull();
  });
});
