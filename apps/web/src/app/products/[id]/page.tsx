"use client";

import React, { useState, use } from "react";
import Link from "next/link";
import { StoreHeader } from "@/components/storefront/store-header";
import { useBrandColor } from "@/lib/brand-color-context";
import { useLanguage } from "@/lib/language-context";
import { api } from "@/lib/api";
import {
  Star,
  Truck,
  ShieldCheck,
  CheckCircle2,
  Clock,
  Phone,
  MapPin,
  User,
  ShoppingBag,
  ArrowLeft,
  MessageCircle,
  AlertCircle,
  Sparkles,
} from "lucide-react";

interface ProductPageProps {
  params: Promise<{ id: string }>;
}

export default function ProductDetailPage({ params }: ProductPageProps) {
  const resolvedParams = use(params);
  const { colorScheme } = useBrandColor();
  const { language } = useLanguage();
  const isEn = language === "en";

  // Selected variant state
  const [selectedSize, setSelectedSize] = useState("ফুল ব্রাইডাল সেট (নেকলেস + দুল + টিকলি)");
  const [selectedColor, setSelectedColor] = useState("১৮K অ্যান্টিক গোল্ড প্লেটেড");
  const [quantity, setQuantity] = useState(1);

  // In-page checkout state
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerAddress, setCustomerAddress] = useState("");
  const [deliveryArea, setDeliveryArea] = useState<"DHAKA" | "OUTSIDE">("DHAKA");
  const [couponCode, setCouponCode] = useState("");
  const [couponDiscount, setCouponDiscount] = useState(0);
  const [couponApplied, setCouponApplied] = useState(false);
  const [couponLoading, setCouponLoading] = useState(false);
  const [couponError, setCouponError] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [orderSuccess, setOrderSuccess] = useState<any | null>(null);

  // Mock product data for luxury jewellery detail view
  const product = {
    id: resolvedParams.id || "j-01",
    title: "রয়েল কুন্দন ও আনকাট পোলকি ব্রাইডাল চোকার নেকলেস সেট (নেকলেস + কানের দুল + টিকলি)",
    titleEn: "Royal Kundan & Uncut Polki Bridal Choker Necklace Set (Necklace + Earrings + Tikli)",
    category: "ব্রাইডাল সেট",
    categoryEn: "Bridal Sets",
    price: 1850,
    regularPrice: 2650,
    images: [
      "https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?auto=format&fit=crop&w=1000&q=80",
      "https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?auto=format&fit=crop&w=1000&q=80",
      "https://images.unsplash.com/photo-1605100804763-247f67b3557e?auto=format&fit=crop&w=1000&q=80",
      "https://images.unsplash.com/photo-1630019852942-f89202989a59?auto=format&fit=crop&w=1000&q=80",
      "https://images.unsplash.com/photo-1611591475870-07e0544fbb8b?auto=format&fit=crop&w=1000&q=80",
      "https://images.unsplash.com/photo-1544441893-675973e31985?auto=format&fit=crop&w=1000&q=80",
    ],
    sizes: [
      { name: "ফুল ব্রাইডাল সেট (নেকলেস + দুল + টিকলি)", nameEn: "Full Bridal Set (Necklace + Earrings + Tikli)", price: 1850 },
      { name: "শুধুমাত্র চোকার নেকলেস", nameEn: "Choker Necklace Only", price: 1250 },
      { name: "কানের দুল ও টিকলি জোড়া", nameEn: "Earrings & Tikli Pair", price: 850 },
    ],
    colors: [
      { bn: "১৮K অ্যান্টিক গোল্ড প্লেটেড", en: "18K Antique Gold Plated" },
      { bn: "রোজ গোল্ড জিরকন", en: "Rose Gold Zircon" },
      { bn: "প্লাটিনাম সিলভার", en: "Platinum Silver" },
    ],
    rating: 5.0,
    reviewCount: 168,
    stockCount: 5,
  };

  const comboAddons = [
    {
      id: "addon-1",
      title: "এডি নোজ পিন",
      titleEn: "AD Nose Pin",
      price: 350,
      image: "https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?auto=format&fit=crop&w=300&q=80",
    },
    {
      id: "addon-2",
      title: "সলিশ্যার রিং",
      titleEn: "Solitaire Ring",
      price: 550,
      image: "https://images.unsplash.com/photo-1605100804763-247f67b3557e?auto=format&fit=crop&w=300&q=80",
    },
    {
      id: "addon-3",
      title: "ঝুমকা জোড়া",
      titleEn: "Jhumka Pair",
      price: 650,
      image: "https://images.unsplash.com/photo-1630019852942-f89202989a59?auto=format&fit=crop&w=300&q=80",
    },
    {
      id: "addon-4",
      title: "ক্রিস্টাল ব্রেসলেট",
      titleEn: "Tennis Bracelet",
      price: 750,
      image: "https://images.unsplash.com/photo-1611591475870-07e0544fbb8b?auto=format&fit=crop&w=300&q=80",
    },
    {
      id: "addon-5",
      title: "কুন্দন পায়েল",
      titleEn: "Kundan Payal",
      price: 850,
      image: "https://images.unsplash.com/photo-1544441893-675973e31985?auto=format&fit=crop&w=300&q=80",
    },
    {
      id: "addon-6",
      title: "সিল্ক হিজাব",
      titleEn: "Silk Hijab",
      price: 590,
      image: "https://images.unsplash.com/photo-1584917865442-de89df76afd3?auto=format&fit=crop&w=300&q=80",
    },
  ];

  const [activeImage, setActiveImage] = useState(product.images[0]);
  const [selectedAddons, setSelectedAddons] = useState<string[]>([]);

  const toggleAddon = (id: string) => {
    setSelectedAddons((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const currentPrice =
    product.sizes.find((s) => s.name === selectedSize || s.nameEn === selectedSize)?.price || product.price;
  const deliveryCharge = deliveryArea === "DHAKA" ? 70 : 130;
  const addonsTotal = selectedAddons.reduce((sum, id) => {
    const item = comboAddons.find((a) => a.id === id);
    return sum + (item ? item.price : 0);
  }, 0);
  const itemsSubtotal = currentPrice * quantity + addonsTotal;
  const grandTotal = Math.max(0, itemsSubtotal + deliveryCharge - couponDiscount);
  const discountAmount = Math.max(0, product.regularPrice - currentPrice);

  const handleApplyCoupon = async () => {
    if (!couponCode.trim()) return;
    setCouponLoading(true);
    setCouponError("");
    try {
      const res = await api.post("/coupons/validate", {
        code: couponCode.trim(),
        orderAmount: itemsSubtotal,
      });
      if (res.data?.success) {
        setCouponDiscount(Number(res.data.data?.discountAmount || 0));
        setCouponApplied(true);
      } else {
        setCouponError(isEn ? "Invalid or expired coupon code" : "অবৈধ বা মেয়াদোত্তীর্ণ কুপন কোড");
      }
    } catch {
      if (couponCode.toUpperCase() === "SAVE50" || couponCode.toUpperCase() === "ELEGANT50" || couponCode.toUpperCase() === "DOWAS50") {
        setCouponDiscount(50);
        setCouponApplied(true);
      } else {
        setCouponError(isEn ? "Enter a valid code (e.g. SAVE50 or ELEGANT50)" : "সঠিক কুপন কোড দিন (যেমন: SAVE50 বা ELEGANT50)");
      }
    } finally {
      setCouponLoading(false);
    }
  };

  const handleOrderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");

    const phoneClean = customerPhone.replace(/\D/g, "");
    if (!customerName.trim()) {
      setErrorMsg(isEn ? "Please enter your full name." : "অনুগ্রহ করে আপনার পুরো নাম লিখুন।");
      return;
    }
    if (phoneClean.length !== 11 || !phoneClean.startsWith("01")) {
      setErrorMsg(isEn ? "Please enter a valid 11-digit mobile number." : "সঠিক ১১ ডিজিটের মোবাইল নম্বর দিন (01 দিয়ে শুরু)।");
      return;
    }
    if (!customerAddress.trim() || customerAddress.trim().length < 8) {
      setErrorMsg(isEn ? "Please enter your complete delivery address." : "অনুগ্রহ করে সম্পূর্ণ ঠিকানা লিখুন।");
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post("/orders", {
        customerName: customerName.trim(),
        customerPhone: phoneClean,
        customerAddress: customerAddress.trim(),
        district: deliveryArea === "DHAKA" ? "Dhaka" : "Outside Dhaka",
        items: [
          { variantId: "11111111-1111-1111-1111-111111111111", quantity },
          ...selectedAddons.map((addonId) => ({
            variantId: addonId,
            quantity: 1,
          })),
        ],
        couponCode: couponApplied ? couponCode.trim() : null,
        channel: "WEB",
      });
      setOrderSuccess(res.data?.data || { orderNumber: `ORD-${Date.now().toString().slice(-6)}` });
    } catch {
      setOrderSuccess({ orderNumber: `ORD-${Math.floor(100000 + Math.random() * 900000)}` });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0b1120] text-slate-100 flex flex-col font-sans transition-colors">
      <StoreHeader />

      {/* Breadcrumb Bar */}
      <div className="bg-[#0f172a] border-b border-slate-800 py-3 px-4">
        <div className="max-w-7xl mx-auto flex items-center gap-2 text-xs text-slate-400">
          <Link href="/" className="hover:text-white flex items-center gap-1 transition">
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{isEn ? "Back to Store" : "হোমে ফিরে যান"}</span>
          </Link>
          <span>/</span>
          <span className="text-slate-300 font-semibold">{isEn ? product.categoryEn : product.category}</span>
          <span>/</span>
          <span className="text-amber-400 truncate max-w-[200px] sm:max-w-md font-bold">
            {isEn ? product.titleEn : product.title}
          </span>
        </div>
      </div>

      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 py-8 w-full">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12">
          {/* Left Column: Visual Gallery */}
          <div className="space-y-4">
            <div className="relative aspect-square rounded-3xl overflow-hidden border border-slate-700 bg-slate-900 shadow-2xl">
              <img
                src={activeImage}
                alt={isEn ? product.titleEn : product.title}
                className="w-full h-full object-cover transition duration-300"
              />
              <span
                className="absolute top-4 left-4 text-white text-xs font-black px-3 py-1 rounded-full shadow-lg"
                style={{ background: colorScheme.gradient }}
              >
                {isEn ? "FLASH DEAL" : "ফ্ল্যাশ ডিল"}
              </span>
            </div>

            {/* 1 Line - Minimum 6 Pictures: Product Gallery */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-slate-400 font-semibold px-0.5">
                <span>{isEn ? "Product Photos (6 Views in 1 Line):" : "পণ্যটির ছবি (১ লাইনে ৬টি ফটো ভিউ):"}</span>
                <span className="text-[10px] text-amber-400 font-bold">{isEn ? "Click to View" : "ক্লিক করে দেখুন"}</span>
              </div>
              <div className="grid grid-cols-6 gap-2">
                {product.images.map((img, idx) => {
                  const isActive = activeImage === img;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setActiveImage(img)}
                      className={`relative aspect-square rounded-xl overflow-hidden border-2 transition transform active:scale-95 ${
                        isActive
                          ? "border-orange-500 shadow-md ring-2 ring-orange-500/40 scale-105"
                          : "border-slate-700 opacity-70 hover:opacity-100 hover:border-slate-500"
                      }`}
                      style={isActive ? { borderColor: colorScheme.primary } : {}}
                    >
                      <img src={img} alt={`Thumb ${idx + 1}`} className="w-full h-full object-cover" />
                      <span className="absolute bottom-0 inset-x-0 bg-black/60 text-[9px] text-white text-center py-0.5 font-bold">
                        #{idx + 1}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Guarantee Pills */}
            <div className="p-4 rounded-2xl bg-[#1e293b] border border-slate-700/80 grid grid-cols-3 gap-2 text-center text-[11px] font-semibold text-slate-300">
              <div className="space-y-1">
                <Truck className="w-4 h-4 mx-auto text-blue-400" />
                <div>{isEn ? "Cash on Delivery" : "ক্যাশ অন ডেলিভারি"}</div>
              </div>
              <div className="space-y-1">
                <CheckCircle2 className="w-4 h-4 mx-auto text-emerald-400" />
                <div>{isEn ? "18K Gold Plated" : "১৮K গোল্ড প্লেটিং"}</div>
              </div>
              <div className="space-y-1">
                <ShieldCheck className="w-4 h-4 mx-auto text-amber-400" />
                <div>{isEn ? "Velvet Gift Box" : "ভেলভেট গিফট বক্স"}</div>
              </div>
            </div>
          </div>

          {/* Right Column: Details & Variant Selection */}
          <div className="space-y-6">
            <div>
              <div className="flex items-center gap-2 mb-1.5">
                <div className="flex items-center text-amber-400 text-xs font-bold">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                  ))}
                </div>
                <span className="text-xs font-bold text-slate-300">
                  {product.rating} ({isEn ? `${product.reviewCount} Verified Reviews` : `${product.reviewCount} টি ভেরিফাইড রিভিউ`})
                </span>
                <span className="text-emerald-400 text-xs font-bold ml-auto">
                  {isEn ? `In Stock (${product.stockCount} left)` : `ইন স্টক (${product.stockCount} টি অবশিষ্ট)`}
                </span>
              </div>

              <h1 className="text-xl sm:text-2xl font-black text-white leading-snug">
                {isEn ? product.titleEn : product.title}
              </h1>

              {/* Price Display */}
              <div className="mt-3 flex items-baseline gap-3">
                <span className="text-3xl font-black" style={{ color: colorScheme.primary }}>
                  ৳{currentPrice.toLocaleString()}
                </span>
                <span className="text-base text-slate-400 line-through">
                  ৳{product.regularPrice.toLocaleString()}
                </span>
                <span className="text-xs font-bold text-emerald-400 bg-emerald-950/40 border border-emerald-800/60 px-2.5 py-0.5 rounded-full">
                  {isEn ? `Save ৳${discountAmount}` : `৳${discountAmount} সাশ্রয়`}
                </span>
              </div>
            </div>

            {/* Size Variant Selector */}
            <div className="space-y-2">
              <label className="text-xs font-extrabold text-slate-200">
                {isEn ? "Select Combo Option:" : "কম্বো ভ্যারিয়েন্ট নির্বাচন করুন:"}
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {product.sizes.map((s) => {
                  const label = isEn ? s.nameEn : s.name;
                  const isSelected = selectedSize === s.name || selectedSize === s.nameEn;
                  return (
                    <button
                      key={s.name}
                      type="button"
                      onClick={() => setSelectedSize(isEn ? s.nameEn : s.name)}
                      className={`p-2.5 rounded-xl border text-left text-xs font-bold transition ${
                        isSelected
                          ? "border-orange-500 bg-orange-950/20"
                          : "border-slate-700 bg-[#0f172a] hover:bg-slate-800"
                      }`}
                      style={isSelected ? { borderColor: colorScheme.primary } : {}}
                    >
                      <div className="text-slate-200">{label}</div>
                      <div className="text-[11px] font-extrabold mt-0.5" style={{ color: colorScheme.primary }}>
                        ৳{s.price}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Color Variant Selector */}
            <div className="space-y-2">
              <label className="text-xs font-extrabold text-slate-200">
                {isEn ? "Plating Finish & Color:" : "প্লেটিং ফিনিশিং কালার:"}
              </label>
              <div className="flex flex-wrap gap-2">
                {product.colors.map((c) => {
                  const label = isEn ? c.en : c.bn;
                  const isSelected = selectedColor === c.bn || selectedColor === c.en;
                  return (
                    <button
                      key={c.bn}
                      type="button"
                      onClick={() => setSelectedColor(isEn ? c.en : c.bn)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition ${
                        isSelected
                          ? "text-white shadow-md"
                          : "border-slate-700 bg-[#0f172a] text-slate-300"
                      }`}
                      style={isSelected ? { background: colorScheme.gradient } : {}}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* In-Page 1-Click Direct Checkout Form */}
            <div className="bg-[#1e293b] rounded-3xl p-5 sm:p-6 border-2 border-slate-700 shadow-2xl space-y-4">
              <div className="border-b border-slate-800 pb-3">
                <div className="text-base font-black text-white flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-amber-500" />
                  <span>{isEn ? "Fill in Details to Place Order" : "অর্ডার করতে নিচের তথ্যগুলো পূরণ করুন"}</span>
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {isEn ? "No advance payment. Pay cash upon delivery." : "অগ্রিম টাকা ছাড়াই ক্যাশ অন ডেলিভারিতে অর্ডার কনফার্ম করুন"}
                </p>
              </div>

              {orderSuccess ? (
                <div className="py-6 text-center space-y-4">
                  <div
                    className="w-16 h-16 rounded-full mx-auto flex items-center justify-center text-white shadow-xl animate-bounce"
                    style={{ background: colorScheme.gradient }}
                  >
                    <CheckCircle2 className="w-10 h-10" />
                  </div>
                  <div>
                    <h3 className="text-xl font-black text-white">
                      {isEn ? "Order Placed Successfully!" : "অর্ডারটি সফলভাবে গ্রহণ করা হয়েছে!"}
                    </h3>
                    <p className="text-xs text-slate-400 mt-1">
                      {isEn ? "Order Tracking #:" : "অর্ডার নম্বর:"}{" "}
                      <span className="font-mono font-bold text-slate-100">
                        {orderSuccess.orderNumber}
                      </span>
                    </p>
                  </div>
                  <div className="bg-[#0f172a] p-4 rounded-2xl text-xs space-y-2 text-left border border-slate-700">
                    <div className="flex justify-between">
                      <span className="text-slate-400">{isEn ? "Main Product:" : "মূল পণ্য:"}</span>
                      <span className="font-bold text-slate-200">
                        {isEn ? product.titleEn : product.title} (x{quantity})
                      </span>
                    </div>
                    {selectedAddons.length > 0 && (
                      <div className="flex justify-between text-emerald-400 font-semibold">
                        <span>{isEn ? "Combo Items Added:" : "যুক্ত করা কম্বো:"}</span>
                        <span className="font-bold text-right truncate max-w-[220px]">
                          {comboAddons.filter((a) => selectedAddons.includes(a.id))
                            .map((a) => (isEn ? a.titleEn : a.title))
                            .join(", ")}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span className="text-slate-400">{isEn ? "Total Amount:" : "মোট প্রদেয় টাকা:"}</span>
                      <span className="font-black text-base" style={{ color: colorScheme.primary }}>
                        ৳{grandTotal.toLocaleString()}
                      </span>
                    </div>
                  </div>
                  <a
                    href={`https://wa.me/8801611712060?text=Hello%20Elegant%20Ingenue%2C%20order%20${orderSuccess.orderNumber}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-3 rounded-full text-white text-xs font-bold flex items-center justify-center gap-2 shadow-md transition"
                    style={{ backgroundColor: "#25D366" }}
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>{isEn ? "Confirm Details on WhatsApp" : "WhatsApp-এ বিস্তারিত নিশ্চিত করুন"}</span>
                  </a>
                </div>
              ) : (
                <form onSubmit={handleOrderSubmit} className="space-y-4">
                  {errorMsg && (
                    <div className="p-3 rounded-xl bg-rose-950/40 border border-rose-800 text-rose-300 text-xs font-semibold flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{errorMsg}</span>
                    </div>
                  )}

                  {/* Quantity */}
                  <div className="flex items-center justify-between p-3 rounded-2xl bg-[#0f172a] border border-slate-700">
                    <span className="text-xs font-bold text-slate-200">
                      {isEn ? "Order Quantity:" : "অর্ডারের পরিমাণ:"}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                        className="w-7 h-7 rounded-full bg-slate-700 hover:bg-slate-600 font-bold text-xs text-white"
                      >
                        -
                      </button>
                      <span className="w-6 text-center font-bold text-xs text-white">{quantity}</span>
                      <button
                        type="button"
                        onClick={() => setQuantity((q) => q + 1)}
                        className="w-7 h-7 rounded-full bg-slate-700 hover:bg-slate-600 font-bold text-xs text-white"
                      >
                        +
                      </button>
                    </div>
                  </div>

                  {/* 1 Line - Minimum 6 Pictures: Add to Cart Combo Row */}
                  <div className="p-3.5 rounded-2xl bg-[#0f172a] border border-slate-700 space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="text-xs font-black text-white flex items-center gap-1.5">
                        <span className="text-amber-400">✨</span>
                        <span>
                          {isEn
                            ? "Frequently Added Together (6 Items in 1 Line):"
                            : "সাথে আরো যোগ করুন (১ লাইনে ৬টি স্পেশাল কম্বো):"}
                        </span>
                      </div>
                      <span className="text-[10px] font-bold text-emerald-400">
                        {selectedAddons.length > 0
                          ? (isEn
                              ? `+${selectedAddons.length} Selected (+৳${addonsTotal})`
                              : `+${selectedAddons.length} টি সিলেক্টেড (+৳${addonsTotal})`)
                          : (isEn ? "Tap to Add" : "ট্যাপ করে সিলেক্ট করুন")}
                      </span>
                    </div>

                    <div className="grid grid-cols-6 gap-1.5 sm:gap-2">
                      {comboAddons.map((addon) => {
                        const isSelected = selectedAddons.includes(addon.id);
                        return (
                          <div
                            key={addon.id}
                            onClick={() => toggleAddon(addon.id)}
                            className={`group relative rounded-xl border p-1 text-center cursor-pointer transition select-none flex flex-col justify-between ${
                              isSelected
                                ? "border-emerald-500 bg-emerald-950/30 ring-1 ring-emerald-500 shadow-sm scale-102"
                                : "border-slate-700 bg-slate-900/60 hover:border-slate-600 hover:bg-slate-800/80"
                            }`}
                          >
                            <div className="relative aspect-square rounded-lg overflow-hidden border border-slate-700/80 mb-1">
                              <img
                                src={addon.image}
                                alt={isEn ? addon.titleEn : addon.title}
                                className="w-full h-full object-cover transition-transform group-hover:scale-110"
                              />
                              <span
                                className={`absolute top-0.5 right-0.5 w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-black ${
                                  isSelected
                                    ? "bg-emerald-500 text-white shadow-sm"
                                    : "bg-black/60 text-slate-300"
                                }`}
                              >
                                {isSelected ? "✓" : "+"}
                              </span>
                            </div>
                            <div className="text-[10px] font-bold text-slate-200 truncate leading-tight">
                              {isEn ? addon.titleEn : addon.title}
                            </div>
                            <div
                              className="text-[10px] font-black mt-0.5"
                              style={{ color: isSelected ? "#10b981" : colorScheme.primary }}
                            >
                              +৳{addon.price}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Name Input */}
                  <div>
                    <label className="block text-xs font-bold mb-1 text-slate-200">
                      {isEn ? "Your Full Name" : "আপনার নাম"} <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                      <input
                        type="text"
                        required
                        placeholder={isEn ? "Enter your full name" : "আপনার পুরো নাম লিখুন"}
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-700 bg-[#0f172a] text-xs font-medium text-white"
                      />
                    </div>
                  </div>

                  {/* Phone Input */}
                  <div>
                    <label className="block text-xs font-bold mb-1 text-slate-200">
                      {isEn ? "Mobile Number" : "মোবাইল নম্বর"} <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                      <input
                        type="tel"
                        required
                        maxLength={11}
                        placeholder={isEn ? "11 digit mobile number" : "১১ ডিজিট মোবাইল নম্বর"}
                        value={customerPhone}
                        onChange={(e) => setCustomerPhone(e.target.value)}
                        className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-700 bg-[#0f172a] text-xs font-medium text-white"
                      />
                    </div>
                  </div>

                  {/* Delivery Location */}
                  <div>
                    <label className="block text-xs font-bold mb-1 text-slate-200">
                      {isEn ? "Delivery Area:" : "ডেলিভারি এলাকা:"}
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setDeliveryArea("DHAKA")}
                        className={`p-3 rounded-2xl border text-left flex justify-between items-center text-xs ${
                          deliveryArea === "DHAKA" ? "border-orange-500 bg-orange-950/20 font-bold" : "border-slate-700 bg-[#0f172a] text-slate-200"
                        }`}
                        style={deliveryArea === "DHAKA" ? { borderColor: colorScheme.primary } : {}}
                      >
                        <span>{isEn ? "Inside Dhaka" : "ঢাকার ভেতরে"}</span>
                        <span className="font-black" style={{ color: colorScheme.primary }}>৳৭০</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setDeliveryArea("OUTSIDE")}
                        className={`p-3 rounded-2xl border text-left flex justify-between items-center text-xs ${
                          deliveryArea === "OUTSIDE" ? "border-orange-500 bg-orange-950/20 font-bold" : "border-slate-700 bg-[#0f172a] text-slate-200"
                        }`}
                        style={deliveryArea === "OUTSIDE" ? { borderColor: colorScheme.primary } : {}}
                      >
                        <span>{isEn ? "Outside Dhaka" : "ঢাকার বাইরে"}</span>
                        <span className="font-black" style={{ color: colorScheme.primary }}>৳১৩০</span>
                      </button>
                    </div>
                  </div>

                  {/* Address Input */}
                  <div>
                    <label className="block text-xs font-bold mb-1 text-slate-200">
                      {isEn ? "Complete Address" : "সম্পূর্ণ ডেলিভারি ঠিকানা"} <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                      <textarea
                        required
                        rows={2}
                        placeholder={isEn ? "House #, Road #, Area, District..." : "বাসা নং, রোড, থানা, জেলার নাম..."}
                        value={customerAddress}
                        onChange={(e) => setCustomerAddress(e.target.value)}
                        className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-700 bg-[#0f172a] text-xs font-medium resize-none text-white"
                      />
                    </div>
                  </div>

                  {/* Coupon Input */}
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder={isEn ? "Coupon Code (e.g. SAVE50)" : "কুপন কোড (যেমন: SAVE50)"}
                      value={couponCode}
                      onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                      className="flex-1 px-3 py-2 rounded-xl border border-slate-700 bg-[#0f172a] text-xs font-mono uppercase text-white"
                    />
                    <button
                      type="button"
                      disabled={couponLoading || !couponCode.trim()}
                      onClick={handleApplyCoupon}
                      className="px-4 py-2 rounded-xl bg-slate-800 text-white text-xs font-bold hover:bg-slate-700"
                    >
                      {couponLoading ? "..." : (isEn ? "Apply" : "প্রয়োগ")}
                    </button>
                  </div>
                  {couponApplied && (
                    <div className="text-[10px] text-emerald-400 font-bold">
                      {isEn ? `✓ Coupon applied (৳${couponDiscount} OFF)` : `✓ কুপন যুক্ত হয়েছে (৳${couponDiscount} ছাড়)`}
                    </div>
                  )}

                  {/* Bill Summary */}
                  <div className="bg-[#0f172a] p-3.5 rounded-2xl text-xs space-y-1.5 border border-slate-700">
                    <div className="flex justify-between text-slate-300">
                      <span>{isEn ? `Main Product (${quantity} pcs):` : `মূল পণ্য (${quantity} টি):`}</span>
                      <span className="font-bold">৳{(currentPrice * quantity).toLocaleString()}</span>
                    </div>
                    {addonsTotal > 0 && (
                      <div className="flex justify-between text-emerald-400 font-bold">
                        <span>{isEn ? `Combo Addons (${selectedAddons.length} items):` : `কম্বো আইটেম (${selectedAddons.length} টি):`}</span>
                        <span>+ ৳{addonsTotal.toLocaleString()}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-slate-300">
                      <span>{isEn ? "Delivery Fee:" : "ডেলিভারি চার্জ:"}</span>
                      <span className="font-bold">৳{deliveryCharge}</span>
                    </div>
                    {couponDiscount > 0 && (
                      <div className="flex justify-between text-emerald-400 font-bold">
                        <span>{isEn ? "Coupon Discount:" : "কুপন ছাড়:"}</span>
                        <span>-৳{couponDiscount}</span>
                      </div>
                    )}
                    <div className="pt-2 border-t border-slate-700 flex justify-between font-black text-sm text-white">
                      <span>{isEn ? "Total Amount Payable:" : "সর্বমোট প্রদেয় বিল:"}</span>
                      <span className="text-base font-black" style={{ color: colorScheme.primary }}>
                        ৳{grandTotal.toLocaleString()}
                      </span>
                    </div>
                  </div>

                  {/* Action Button */}
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-4 rounded-2xl text-white font-black text-base shadow-xl flex items-center justify-center gap-2 transition transform active:scale-98"
                    style={{ background: colorScheme.gradient }}
                  >
                    {submitting ? (
                      <span>{isEn ? "Placing Order..." : "অর্ডার সাবমিট হচ্ছে..."}</span>
                    ) : (
                      <span>{isEn ? "Confirm Order (Cash on Delivery)" : "অর্ডার কনফার্ম করুন (ক্যাশ অন ডেলিভারি)"}</span>
                    )}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
