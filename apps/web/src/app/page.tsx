"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { StoreHeader } from "@/components/storefront/store-header";
import { ProductCard, ProductItem } from "@/components/storefront/product-card";
import { OneClickOrderModal, OrderItemData, SIX_LINE_ADDONS } from "@/components/storefront/one-click-order-modal";
import { LeftDrawerMenu } from "@/components/storefront/left-drawer-menu";
import { useBrandColor } from "@/lib/brand-color-context";
import { useLanguage } from "@/lib/language-context";
import { useDynamicStore } from "@/lib/dynamic-store-context";
import {
  Sparkles,
  Flame,
  Truck,
  ShieldCheck,
  RefreshCcw,
  CheckCircle2,
  Clock,
  PhoneCall,
  MessageCircle,
  ShoppingBag,
  Star,
  ChevronRight,
  ArrowRight,
  Grid,
  Layers,
  Heart,
} from "lucide-react";

const SAMPLE_PRODUCTS: ProductItem[] = [
  // ==========================================
  // 💍 JEWELLERY CATEGORIES
  // ==========================================
  {
    id: "j-01",
    title: "রয়েল কুন্দন ও মিনাকারি পার্ল চোকার নেকলেস সেট (১ চোকার + ১ জোড়া ঝুমকা + ১ টিকলি)",
    titleEn: "Royal Kundan & Meenakari Pearl Choker Necklace Set (Choker + Jhumka + Tikli)",
    category: "নেকলেস ও চোকার",
    categoryEn: "Necklaces & Chokers",
    price: 1850,
    regularPrice: 2650,
    image: "https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?auto=format&fit=crop&w=800&q=80",
    rating: 5.0,
    reviewCount: 168,
    inStock: true,
    isHot: true,
    sizes: ["অ্যাডজাস্টেবল থ্রেড ফিটিং"],
    sizesEn: ["Adjustable Thread Fitting"],
    colors: ["হেরিটেজ গোল্ডেন", "অ্যান্টিক গোল্ড", "রোজ গোল্ড"],
    colorsEn: ["Heritage Gold", "Antique Gold", "Rose Gold"],
  },
  {
    id: "j-02",
    title: "আমেরিকান ডায়মন্ড কাট সলিটায়ার জিরকন ক্রিস্টাল ব্রেসলেট (অ্যান্টি-টার্নিশ ওয়াটারপ্রুফ)",
    titleEn: "American Diamond Cut Solitaire Zircon Crystal Bracelet (Anti-Tarnish Waterproof)",
    category: "ডায়মন্ড কাট জুয়েলারি",
    categoryEn: "Diamond Cut Jewellery",
    price: 1150,
    regularPrice: 1650,
    image: "https://images.unsplash.com/photo-1611591475870-07e0544fbb8b?auto=format&fit=crop&w=800&q=80",
    rating: 4.9,
    reviewCount: 124,
    inStock: true,
    isHot: true,
    sizes: ["স্ট্যান্ডার্ড (৭ ইঞ্চি)", "অ্যাডজাস্টেবল"],
    sizesEn: ["Standard (7 inch)", "Adjustable"],
    colors: ["হোয়াইট গোল্ড / সিলভার", "রোজ গোল্ড", "ক্লাসিক গোল্ড"],
    colorsEn: ["White Gold / Silver", "Rose Gold", "Classic Gold"],
  },
  {
    id: "j-03",
    title: "লাক্সারি সুইটওয়াটার পার্ল ড্রপ ঝুমকা ও পার্টি কানের দুল জোড়া",
    titleEn: "Luxury Sweetwater Pearl Drop Jhumka & Party Earrings Pair",
    category: "কানের দুল ও ঝুমকা",
    categoryEn: "Earrings & Jhumkas",
    price: 850,
    regularPrice: 1250,
    image: "https://images.unsplash.com/photo-1630019852942-f89202989a59?auto=format&fit=crop&w=800&q=80",
    rating: 4.8,
    reviewCount: 89,
    inStock: true,
    isHot: false,
    sizes: ["মিডিয়াম ড্রপ সাইজ"],
    sizesEn: ["Medium Drop Size"],
    colors: ["১৮K গোল্ডেন প্লেটিং", "ভিন্টেজ সিলভার"],
    colorsEn: ["18K Gold Plated", "Vintage Silver"],
  },
  {
    id: "j-04",
    title: "এক্সক্লুসিভ ব্রাইডাল পোলকি কুন্দন রানি হার ও ব্রাইডাল চোকার কম্বো মেগা সেট",
    titleEn: "Exclusive Bridal Polki Kundan Rani Haar & Choker Combo Mega Set",
    category: "ব্রাইডাল সেট",
    categoryEn: "Bridal Sets",
    price: 3850,
    regularPrice: 5200,
    image: "https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?auto=format&fit=crop&w=800&q=80",
    rating: 5.0,
    reviewCount: 94,
    inStock: true,
    isHot: true,
    sizes: ["ফুল ব্রাইডাল সেট"],
    sizesEn: ["Full Bridal Set"],
    colors: ["রয়েল ব্রাইডাল গোল্ড"],
    colorsEn: ["Royal Bridal Gold"],
  },
  {
    id: "j-05",
    title: "রোজ গোল্ড প্লেটেড বাটারফ্লাই কিউবিক জিরকোনিয়া অ্যাডজাস্টেবল ফিঙ্গার রিং",
    titleEn: "Rose Gold Plated Butterfly Cubic Zirconia Adjustable Finger Ring",
    category: "ফিঙ্গার রিং / আংটি",
    categoryEn: "Finger Rings",
    price: 650,
    regularPrice: 950,
    image: "https://images.unsplash.com/photo-1605100804763-247f67b3557e?auto=format&fit=crop&w=800&q=80",
    rating: 4.9,
    reviewCount: 142,
    inStock: true,
    isHot: false,
    sizes: ["ফ্রি সাইজ (অ্যাডজাস্টেবল)"],
    sizesEn: ["Free Size (Adjustable)"],
    colors: ["রোজ গোল্ড", "প্লাটিনাম সিলভার"],
    colorsEn: ["Rose Gold", "Platinum Silver"],
  },
  {
    id: "j-06",
    title: "ট্রেডিশনাল গোল্ডেন হ্যান্ডক্রাফটেড জয়পুরি কাটিং চুড়ি / বালা জোড়া (২ পিস সেট)",
    titleEn: "Traditional Golden Handcrafted Jaipuri Cutting Bangles / Bala Pair (2 Pcs)",
    category: "চুড়ি ও বালা",
    categoryEn: "Bangles & Bala",
    price: 1450,
    regularPrice: 1950,
    image: "https://images.unsplash.com/photo-1515562141207-7a88fb7ce338?auto=format&fit=crop&w=800&q=80",
    rating: 4.8,
    reviewCount: 76,
    inStock: true,
    isHot: false,
    sizes: ["২.৪ সাইজ", "২.৬ সাইজ", "২.৮ সাইজ"],
    sizesEn: ["Size 2.4", "Size 2.6", "Size 2.8"],
    colors: ["মাইক্রন গোল্ড প্লেটেড"],
    colorsEn: ["Micron Gold Plated"],
  },
  {
    id: "j-07",
    title: "আমেরিকান ডায়মন্ড (AD) রয়্যাল এমারেল্ড গ্রিন ড্রপ পার্টি নেকলেস ও কানের দুল কম্বো সেট",
    titleEn: "American Diamond (AD) Royal Emerald Green Drop Party Necklace & Earrings Set",
    category: "ডায়মন্ড কাট জুয়েলারি",
    categoryEn: "Diamond Cut Jewellery",
    price: 2150,
    regularPrice: 2950,
    image: "https://images.unsplash.com/photo-1599643477877-530eb83abc8e?auto=format&fit=crop&w=800&q=80",
    rating: 4.9,
    reviewCount: 110,
    inStock: true,
    isHot: true,
    sizes: ["লং অ্যান্ড শর্ট অ্যাডজাস্টেবল"],
    sizesEn: ["Long & Short Adjustable"],
    colors: ["এমারেল্ড গ্রিন জিরকন", "রুবি রেড জিরকন", "রয়েল স্যাফায়ার ব্লু"],
    colorsEn: ["Emerald Green Zircon", "Ruby Red Zircon", "Royal Sapphire Blue"],
  },
  {
    id: "j-08",
    title: "রয়েল কুন্দন অ্যাডজাস্টেবল ফিঙ্গার রিং ও ক্রিস্টাল পার্টি পায়েল কম্বো",
    titleEn: "Royal Kundan Adjustable Finger Ring & Crystal Party Anklet Combo",
    category: "পায়েল ও নূপুর",
    categoryEn: "Payal & Anklets",
    price: 850,
    regularPrice: 1200,
    image: "https://images.unsplash.com/photo-1544441893-675973e31985?auto=format&fit=crop&w=800&q=80",
    rating: 4.8,
    reviewCount: 65,
    inStock: true,
    isHot: false,
    sizes: ["ফ্রি সাইজ (অ্যাডজাস্টেবল)"],
    sizesEn: ["Free Size (Adjustable)"],
    colors: ["হেরিটেজ এন্টিক গোল্ড"],
    colorsEn: ["Heritage Antique Gold"],
  },
  {
    id: "j-09",
    title: "১৮K গোল্ড প্লেটেড আমেরিকান ডায়মন্ড কাট ফ্লাওয়ার প্রেসড নাকফুল ও নথ কম্বো",
    titleEn: "18K Gold Plated American Diamond Cut Flower Pressed Nose Pin & Nath Combo",
    category: "নাকফুল ও নথ",
    categoryEn: "Nose Pins",
    price: 490,
    regularPrice: 750,
    image: "https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?auto=format&fit=crop&w=800&q=80",
    rating: 4.9,
    reviewCount: 92,
    inStock: true,
    isHot: false,
    sizes: ["প্রেসড / ক্লিপ-অন", "পিয়ার্সিং"],
    sizesEn: ["Clip-on", "Piercing"],
    colors: ["গোল্ডেন ক্রিস্টাল", "সিলভার জিরকন"],
    colorsEn: ["Golden Crystal", "Silver Zircon"],
  },

  // ==========================================
  // 🧕 HIJAB CATEGORIES
  // ==========================================
  {
    id: "h-01",
    title: "টার্কিশ লাক্সারি সাটিন সিল্ক প্রিমিয়াম পার্টি হিজাব (সফট গ্লসি ও নন-স্লিপ)",
    titleEn: "Turkish Luxury Satin Silk Premium Party Hijab (Soft Glossy & Non-Slip)",
    category: "প্রিমিয়াম সিল্ক হিজাব",
    categoryEn: "Premium Silk Hijab",
    price: 750,
    regularPrice: 1150,
    image: "https://images.unsplash.com/photo-1584917865442-de89df76afd3?auto=format&fit=crop&w=800&q=80",
    rating: 4.9,
    reviewCount: 135,
    inStock: true,
    isHot: true,
    sizes: ["স্ট্যান্ডার্ড ম্যাক্সি (৭৫ x ৩৫ ইঞ্চি)"],
    sizesEn: ["Standard Maxi (75 x 35 inch)"],
    colors: ["মরক্কান অলিভ", "শ্যাম্পেন গোল্ড", "মিডনাইট ব্ল্যাক", "ডাস্টি পিঙ্ক"],
    colorsEn: ["Moroccan Olive", "Champagne Gold", "Midnight Black", "Dusty Pink"],
  },
  {
    id: "h-02",
    title: "প্রিমিয়াম বাবল শিফন ও জর্জেট হিজাব কম্বো সেট (৩ পিস মেগা প্যাক)",
    titleEn: "Premium Bubble Chiffon & Georgette Hijab Combo Set (Pack of 3)",
    category: "জর্জেট ও শিফন হিজাব",
    categoryEn: "Georgette & Chiffon",
    price: 1190,
    regularPrice: 1750,
    image: "https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?auto=format&fit=crop&w=800&q=80",
    rating: 5.0,
    reviewCount: 218,
    inStock: true,
    isHot: true,
    sizes: ["ম্যাক্সি সাইজ (৮০ x ৩৮ ইঞ্চি)"],
    sizesEn: ["Maxi Size (80 x 38 inch)"],
    colors: ["প্যাস্টেল কম্বো (৩ পিস)", "ডার্ক রয়েল কম্বো (৩ পিস)", "অফিস নুড কম্বো (৩ পিস)"],
    colorsEn: ["Pastel Combo (3 Pcs)", "Dark Royal Combo (3 Pcs)", "Office Nude Combo (3 Pcs)"],
  },
  {
    id: "h-03",
    title: "১০০% পিওর অরগানিক কটন ব্রেথেবল ডেইলি হিজাব (লাইটওয়েট ও নন-স্লিপ)",
    titleEn: "100% Pure Organic Cotton Breathable Daily Hijab (Lightweight & Non-Slip)",
    category: "কটন ডেইলি হিজাব",
    categoryEn: "Cotton Hijabs",
    price: 550,
    regularPrice: 850,
    image: "https://images.unsplash.com/photo-1609357605129-26f69add5d6e?auto=format&fit=crop&w=800&q=80",
    rating: 4.8,
    reviewCount: 97,
    inStock: true,
    isHot: false,
    sizes: ["ফ্রি সাইজ"],
    sizesEn: ["Free Size"],
    colors: ["কফি ব্রাউন", "অফ হোয়াইট", "নেভি ব্লু", "মরোক্কান গ্রে"],
    colorsEn: ["Coffee Brown", "Off White", "Navy Blue", "Moroccan Grey"],
  },
  {
    id: "h-04",
    title: "লাক্সারি ডাবল লেয়ার ইনস্ট্যান্ট খিমার ও হিজাব উইথ নিওপ্রিন কাফ",
    titleEn: "Luxury Double Layer Instant Khimar & Hijab with Neoprene Cuff",
    category: "খিমার ও ইনস্ট্যান্ট হিজাব",
    categoryEn: "Instant & Khimar",
    price: 1450,
    regularPrice: 1950,
    image: "https://images.unsplash.com/photo-1594938298603-c8148c4dae35?auto=format&fit=crop&w=800&q=80",
    rating: 5.0,
    reviewCount: 164,
    inStock: true,
    isHot: true,
    sizes: ["ফুল কাভারেজ খিমার (লং)"],
    sizesEn: ["Full Coverage Khimar (Long)"],
    colors: ["জেট ব্ল্যাক", "ডিপ মেরুন", "রয়েল নেভি", "চকলেট ব্রাউন"],
    colorsEn: ["Jet Black", "Deep Maroon", "Royal Navy", "Chocolate Brown"],
  },
  {
    id: "h-05",
    title: "অ্যান্টি-স্ন্যাগ আল্ট্রা-স্ট্রং ম্যাগনেটিক হিজাব পিন ও ব্রোচ সেট (৪ জোড়া লাক্সারি বক্স)",
    titleEn: "Anti-Snag Ultra-Strong Magnetic Hijab Pins & Brooches Set (4 Pairs Box)",
    category: "ম্যাগনেটিক পিন ও ব্রোচ",
    categoryEn: "Pins & Brooches",
    price: 490,
    regularPrice: 750,
    image: "https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?auto=format&fit=crop&w=800&q=80",
    rating: 4.9,
    reviewCount: 182,
    inStock: true,
    isHot: false,
    sizes: ["৪ জোড়া কম্বো বক্স"],
    sizesEn: ["4 Pairs Combo Box"],
    colors: ["ম্যাট গোল্ড + গানমেটাল + রোজ গোল্ড + সিলভার"],
    colorsEn: ["Matte Gold + Gunmetal + Rose Gold + Silver"],
  },
  {
    id: "h-06",
    title: "অ্যান্টি-স্লিপ ফ্লেক্সিবল কটন ইনার ক্যাপ ও টাই-ব্যাক আন্ডারস্কার্ফ (৩ পিস সেট)",
    titleEn: "Anti-Slip Flexible Cotton Inner Cap & Tie-Back Underscarf (3 Pcs Set)",
    category: "ইনার ক্যাপ ও আন্ডারস্কার্ফ",
    categoryEn: "Inner Caps",
    price: 390,
    regularPrice: 600,
    image: "https://images.unsplash.com/photo-1584917865442-de89df76afd3?auto=format&fit=crop&w=800&q=80",
    rating: 4.8,
    reviewCount: 75,
    inStock: true,
    isHot: false,
    sizes: ["ফ্রি সাইজ অ্যাডজাস্টেবল"],
    sizesEn: ["Free Size Adjustable"],
    colors: ["ব্ল্যাক + নুড + অফ-হোয়াইট"],
    colorsEn: ["Black + Nude + Off-White"],
  },

  // ==========================================
  // 🛏️ HOME & LIVING CATEGORIES
  // ==========================================
  {
    id: "b-01",
    title: "১০০% পিওর কটন লাক্সারি কিং সাইজ বেডশিট সেট (১ চাদর + ২ বালিশ কভার)",
    titleEn: "100% Pure Cotton Luxury King Size Bedsheet Set (1 Sheet + 2 Pillow Covers)",
    category: "লাক্সারি বেডশিট ও চাদর",
    categoryEn: "Luxury Bedsheets",
    price: 1550,
    regularPrice: 2250,
    image: "https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?auto=format&fit=crop&w=800&q=80",
    rating: 4.9,
    reviewCount: 198,
    inStock: true,
    isHot: true,
    sizes: ["কিং সাইজ (৭.৫ x ৮.৫ ফুট)"],
    sizesEn: ["King Size (7.5 x 8.5 ft)"],
    colors: ["রয়েল ব্লু ফ্লোরাল", "তুর্কি পেস্টেল গোল্ড", "ক্লাসিক আইভরি রোজ"],
    colorsEn: ["Royal Blue Floral", "Turkish Pastel Gold", "Classic Ivory Rose"],
  },
  {
    id: "c-01",
    title: "লাক্সারি ব্ল্যাকআউট ভেলভেট আইলেট উইন্ডো ও ডোর পর্দা (২ পিস সেট - ৭ ফুট)",
    titleEn: "Luxury Blackout Velvet Eyelet Window & Door Curtains (2 Pcs Set - 7ft)",
    category: "ডিজাইনার পর্দা (Curtains)",
    categoryEn: "Designer Curtains",
    price: 1850,
    regularPrice: 2750,
    image: "https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=800&q=80",
    rating: 4.8,
    reviewCount: 88,
    inStock: true,
    isHot: false,
    sizes: ["উইন্ডো (৫ x ৭ ফুট)", "ডোর (৫ x ৮ ফুট)"],
    sizesEn: ["Window (5 x 7 ft)", "Door (5 x 8 ft)"],
    colors: ["ডিপ এমারেল্ড গ্রিন", "রয়েল ভেলভেট গ্রে", "চকলেট ব্রাউন"],
    colorsEn: ["Deep Emerald Green", "Royal Velvet Grey", "Chocolate Brown"],
  },
  {
    id: "cc-01",
    title: "ডিজাইনার গোল্ডেন এমব্রয়ডারি ভেলভেট কুশন কভার সেট (৫ পিস মেগা কম্বো)",
    titleEn: "Designer Golden Embroidered Velvet Cushion Covers Set (Pack of 5)",
    category: "কুশন কভার সেট",
    categoryEn: "Cushion Covers",
    price: 990,
    regularPrice: 1550,
    image: "https://images.unsplash.com/photo-1584100936595-c0654b55a2e2?auto=format&fit=crop&w=800&q=80",
    rating: 5.0,
    reviewCount: 145,
    inStock: true,
    isHot: true,
    sizes: ["১৬ x ১৬ ইঞ্চি স্ট্যান্ডার্ড"],
    sizesEn: ["16 x 16 inch Standard"],
    colors: ["হেরিটেজ গোল্ডেন কম্বো", "মরক্কান নেভি কম্বো", "রয়েল মেরুন কম্বো"],
    colorsEn: ["Heritage Gold Combo", "Moroccan Navy Combo", "Royal Maroon Combo"],
  },
  // ==========================================
  // 🛏️ HOME & LIVING — EXTRA PRODUCTS
  // ==========================================
  {
    id: "b-02",
    title: "ডিজিটাল থ্রিডি সাটিন কটন বেডশিট সেট — ডাবল সাইজ (১ চাদর + ২ বালিশ কভার)",
    titleEn: "Digital 3D Satin Cotton Bedsheet Set — Double Size (1 Sheet + 2 Pillow Covers)",
    category: "লাক্সারি বেডশিট ও চাদর",
    categoryEn: "Luxury Bedsheets",
    price: 1250,
    regularPrice: 1850,
    image: "https://images.unsplash.com/photo-1631049307264-da0ec9d70304?auto=format&fit=crop&w=800&q=80",
    rating: 4.8,
    reviewCount: 112,
    inStock: true,
    isHot: false,
    sizes: ["ডাবল সাইজ (৬.৫ x ৭.৫ ফুট)"],
    sizesEn: ["Double Size (6.5 x 7.5 ft)"],
    colors: ["ফুলেল প্রিন্ট পিঙ্ক", "ব্লু গার্ডেন প্রিন্ট", "ম্যান্ডালা হোয়াইট"],
    colorsEn: ["Floral Print Pink", "Blue Garden Print", "Mandala White"],
  },
  {
    id: "b-03",
    title: "সুপার টুইল মাইক্রোফাইবার কিং সাইজ বেডশিট + ২ বালিশ কভার + ১ কুইল্ট কভার কম্বো",
    titleEn: "Super Twill Microfiber King Size Bedsheet + 2 Pillow + 1 Quilt Cover Combo",
    category: "লাক্সারি বেডশিট ও চাদর",
    categoryEn: "Luxury Bedsheets",
    price: 1850,
    regularPrice: 2650,
    image: "https://images.unsplash.com/photo-1555041469-a586c61ea9bc?auto=format&fit=crop&w=800&q=80",
    rating: 4.9,
    reviewCount: 87,
    inStock: true,
    isHot: true,
    sizes: ["কিং সাইজ (৭.৫ x ৮.৫ ফুট)"],
    sizesEn: ["King Size (7.5 x 8.5 ft)"],
    colors: ["অ্যাশ গ্রে", "আইভরি ক্রিম", "সি ব্লু"],
    colorsEn: ["Ash Grey", "Ivory Cream", "Sea Blue"],
  },
  {
    id: "c-02",
    title: "প্রিমিয়াম অয়েল পেইন্টিং প্রিন্ট লিনেন পর্দা — প্যানেল পেয়ার (২ পিস ৮ ফুট)",
    titleEn: "Premium Oil Painting Print Linen Curtain Panel Pair (2 Pcs 8ft)",
    category: "ডিজাইনার পর্দা (Curtains)",
    categoryEn: "Designer Curtains",
    price: 2150,
    regularPrice: 3100,
    image: "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?auto=format&fit=crop&w=800&q=80",
    rating: 4.7,
    reviewCount: 54,
    inStock: true,
    isHot: false,
    sizes: ["৫ x ৮ ফুট প্যানেল"],
    sizesEn: ["5 x 8 ft Panel"],
    colors: ["বোটানিকাল গ্রিন", "রাস্ট টেরাকোটা", "স্লেট ব্লু"],
    colorsEn: ["Botanical Green", "Rust Terracotta", "Slate Blue"],
  },
  {
    id: "cc-02",
    title: "মরক্কান জ্যামেট্রিক ভেলভেট কুশন কভার ৪ পিস সেট (১৮x১৮ ইঞ্চি)",
    titleEn: "Moroccan Geometric Velvet Cushion Cover 4 Pcs Set (18x18 inch)",
    category: "কুশন কভার সেট",
    categoryEn: "Cushion Covers",
    price: 850,
    regularPrice: 1350,
    image: "https://images.unsplash.com/photo-1567016432779-094069958ea5?auto=format&fit=crop&w=800&q=80",
    rating: 4.8,
    reviewCount: 69,
    inStock: true,
    isHot: false,
    sizes: ["১৮ x ১৮ ইঞ্চি"],
    sizesEn: ["18 x 18 inch"],
    colors: ["মাস্টার্ড ইয়েলো সেট", "ইন্ডিগো ব্লু সেট", "টেরাকোটা অরেঞ্জ সেট"],
    colorsEn: ["Mustard Yellow Set", "Indigo Blue Set", "Terracotta Orange Set"],
  },
  {
    id: "cc-03",
    title: "জ্যাকার্ড বোনা ফ্লোরাল সিল্ক কুশন কভার — ৬ পিস গিফট বক্স সেট",
    titleEn: "Jacquard Woven Floral Silk Cushion Cover — 6 Pcs Gift Box Set",
    category: "কুশন কভার সেট",
    categoryEn: "Cushion Covers",
    price: 1150,
    regularPrice: 1750,
    image: "https://images.unsplash.com/photo-1540518614846-7eded433c457?auto=format&fit=crop&w=800&q=80",
    rating: 5.0,
    reviewCount: 93,
    inStock: true,
    isHot: true,
    sizes: ["১৬ x ১৬ ইঞ্চি গিফট বক্স"],
    sizesEn: ["16 x 16 inch Gift Box"],
    colors: ["রয়েল ব্লু ফ্লোরাল", "গোল্ডেন ক্রিমসন", "ডাস্কি পিঙ্ক রোজ"],
    colorsEn: ["Royal Blue Floral", "Golden Crimson", "Dusky Pink Rose"],
  },
];

export interface StoreCategory {
  id: string;
  department: "all" | "jewellery" | "hijab" | "home";
  bn: string;
  en: string;
  image: string;
  badge?: string;
  badgeEn?: string;
  itemCount: number;
}

const CATEGORIES: StoreCategory[] = [
  {
    id: "all",
    department: "all",
    bn: "সব কালেকশন",
    en: "All Collections",
    image: "https://images.unsplash.com/photo-1515562141207-7a88fb7ce338?auto=format&fit=crop&w=400&q=80",
    itemCount: 18,
  },
  // 💍 Jewellery
  {
    id: "diamond-cut",
    department: "jewellery",
    bn: "ডায়মন্ড কাট জুয়েলারি",
    en: "Diamond Cut",
    image: "https://images.unsplash.com/photo-1599643477877-530eb83abc8e?auto=format&fit=crop&w=400&q=80",
    badge: "হট ট্রেন্ড",
    badgeEn: "Hot Trend",
    itemCount: 4,
  },
  {
    id: "bangles",
    department: "jewellery",
    bn: "চুড়ি ও বালা",
    en: "Bangles & Bala",
    image: "https://images.unsplash.com/photo-1515562141207-7a88fb7ce338?auto=format&fit=crop&w=400&q=80",
    badge: "জনপ্রিয়",
    badgeEn: "Popular",
    itemCount: 6,
  },
  {
    id: "earrings",
    department: "jewellery",
    bn: "কানের দুল ও ঝুমকা",
    en: "Earrings & Jhumkas",
    image: "https://images.unsplash.com/photo-1630019852942-f89202989a59?auto=format&fit=crop&w=400&q=80",
    badge: "বেস্টসেলার",
    badgeEn: "Best Seller",
    itemCount: 5,
  },
  {
    id: "rings",
    department: "jewellery",
    bn: "ফিঙ্গার রিং / আংটি",
    en: "Finger Rings",
    image: "https://images.unsplash.com/photo-1605100804763-247f67b3557e?auto=format&fit=crop&w=400&q=80",
    itemCount: 5,
  },
  {
    id: "necklace",
    department: "jewellery",
    bn: "নেকলেস ও চোকার",
    en: "Necklaces & Chokers",
    image: "https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?auto=format&fit=crop&w=400&q=80",
    itemCount: 7,
  },
  {
    id: "bridal",
    department: "jewellery",
    bn: "ব্রাইডাল সেট",
    en: "Bridal Sets",
    image: "https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?auto=format&fit=crop&w=400&q=80",
    badge: "মেগা ডিল",
    badgeEn: "Mega Deal",
    itemCount: 3,
  },
  {
    id: "payal",
    department: "jewellery",
    bn: "পায়েল ও নূপুর",
    en: "Payal & Anklets",
    image: "https://images.unsplash.com/photo-1544441893-675973e31985?auto=format&fit=crop&w=400&q=80",
    itemCount: 3,
  },
  {
    id: "nose-pins",
    department: "jewellery",
    bn: "নাকফুল ও নথ",
    en: "Nose Pins",
    image: "https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?auto=format&fit=crop&w=400&q=80",
    itemCount: 2,
  },

  // 🧕 Hijab Collection
  {
    id: "silk-hijab",
    department: "hijab",
    bn: "প্রিমিয়াম সিল্ক হিজাব",
    en: "Silk Hijabs",
    image: "https://images.unsplash.com/photo-1584917865442-de89df76afd3?auto=format&fit=crop&w=400&q=80",
    badge: "নতুন",
    badgeEn: "New",
    itemCount: 5,
  },
  {
    id: "georgette-hijab",
    department: "hijab",
    bn: "জর্জেট ও শিফন হিজাব",
    en: "Georgette & Chiffon",
    image: "https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?auto=format&fit=crop&w=400&q=80",
    badge: "টপ রেটেড",
    badgeEn: "Top Rated",
    itemCount: 6,
  },
  {
    id: "cotton-hijab",
    department: "hijab",
    bn: "কটন ডেইলি হিজাব",
    en: "Cotton Hijabs",
    image: "https://images.unsplash.com/photo-1609357605129-26f69add5d6e?auto=format&fit=crop&w=400&q=80",
    itemCount: 4,
  },
  {
    id: "khimar-hijab",
    department: "hijab",
    bn: "খিমার ও ইনস্ট্যান্ট হিজাব",
    en: "Instant & Khimar",
    image: "https://images.unsplash.com/photo-1594938298603-c8148c4dae35?auto=format&fit=crop&w=400&q=80",
    itemCount: 4,
  },
  {
    id: "hijab-pins",
    department: "hijab",
    bn: "ম্যাগনেটিক পিন ও ব্রোচ",
    en: "Pins & Brooches",
    image: "https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?auto=format&fit=crop&w=400&q=80",
    itemCount: 3,
  },
  {
    id: "inner-cap",
    department: "hijab",
    bn: "ইনার ক্যাপ ও আন্ডারস্কার্ফ",
    en: "Inner Caps",
    image: "https://images.unsplash.com/photo-1584917865442-de89df76afd3?auto=format&fit=crop&w=400&q=80",
    itemCount: 3,
  },

  // 🛏️ Home & Living
  {
    id: "bedsheet",
    department: "home",
    bn: "লাক্সারি বেডশিট ও চাদর",
    en: "Luxury Bedsheets",
    image: "https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?auto=format&fit=crop&w=400&q=80",
    badge: "জনপ্রিয়",
    badgeEn: "Popular",
    itemCount: 8,
  },
  {
    id: "curtains",
    department: "home",
    bn: "ডিজাইনার পর্দা (Curtains)",
    en: "Designer Curtains",
    image: "https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=400&q=80",
    itemCount: 4,
  },
  {
    id: "cushion-cover",
    department: "home",
    bn: "কুশন কভার সেট",
    en: "Cushion Covers",
    image: "https://images.unsplash.com/photo-1584100936595-c0654b55a2e2?auto=format&fit=crop&w=400&q=80",
    badge: "কম্বো অফার",
    badgeEn: "Combo Offer",
    itemCount: 5,
  },
];

export default function StoreHomePage() {
  const { colorScheme } = useBrandColor();
  const { language } = useLanguage();
  const isEn = language === "en";

  const { state: dynamicStore } = useDynamicStore();
  const { heroBanner, timeline, categories: dynamicCategories, products: dynamicProducts, galleryItems: dynamicGallery } = dynamicStore;
  const heroSlides = heroBanner.slides && heroBanner.slides.length > 0
    ? heroBanner.slides
    : [{ id: "default", image: "/elegant-ingenue-timeline.jpg", link: "#products-section" }];
  const [activeSlide, setActiveSlide] = useState(0);
  const [sliderPaused, setSliderPaused] = useState(false);

  const [selectedDepartment, setSelectedDepartment] = useState<"all" | "jewellery" | "hijab" | "home">("all");
  const [selectedCategoryId, setSelectedCategoryId] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [drawerMenuOpen, setDrawerMenuOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [activeProduct, setActiveProduct] = useState<OrderItemData | null>(null);

  // Live countdown timer for the flash deal section
  const [timeLeft, setTimeLeft] = useState({ hours: 4, minutes: 28, seconds: 45 });

  useEffect(() => {
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev.seconds > 0) return { ...prev, seconds: prev.seconds - 1 };
        if (prev.minutes > 0) return { ...prev, minutes: 59, seconds: 59 };
        if (prev.hours > 0) return { hours: prev.hours - 1, minutes: 59, seconds: 59 };
        return { hours: 4, minutes: 0, seconds: 0 };
      });
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Auto-rotating hero slider
  useEffect(() => {
    if (sliderPaused) return;
    const sliderTimer = setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % heroSlides.length);
    }, 4000);
    return () => clearInterval(sliderTimer);
  }, [sliderPaused, heroSlides.length]);

  const handleInstantOrder = (item: OrderItemData) => {
    setActiveProduct(item);
    setModalOpen(true);
  };

  const handleCategorySelect = (categoryId: string, dept?: "all" | "jewellery" | "hijab" | "home") => {
    setSelectedCategoryId(categoryId);
    if (dept && dept !== "all") {
      setSelectedDepartment(dept);
    }
    const target = document.getElementById("products-section");
    if (target) {
      target.scrollIntoView({ behavior: "smooth" });
    }
  };

  const storeProducts = dynamicProducts?.length ? dynamicProducts : SAMPLE_PRODUCTS;
  const storeCategories = dynamicCategories?.length ? dynamicCategories : CATEGORIES;

  const filteredProducts = storeProducts.filter((p) => {
    // 1. Department match
    if (selectedDepartment === "jewellery" && !p.id.startsWith("j-")) return false;
    if (selectedDepartment === "hijab" && !p.id.startsWith("h-")) return false;
    if (selectedDepartment === "home" && !p.id.startsWith("b-") && !p.id.startsWith("c-") && !p.id.startsWith("cc-")) return false;

    // 2. Specific category match
    let matchesCategory = true;
    if (selectedCategoryId === "all") matchesCategory = true;
    else if (selectedCategoryId === "diamond-cut") matchesCategory = p.category === "ডায়মন্ড কাট জুয়েলারি";
    else if (selectedCategoryId === "bangles") matchesCategory = p.category === "চুড়ি ও বালা";
    else if (selectedCategoryId === "earrings") matchesCategory = p.category === "কানের দুল ও ঝুমকা";
    else if (selectedCategoryId === "rings") matchesCategory = p.category === "ফিঙ্গার রিং / আংটি";
    else if (selectedCategoryId === "necklace") matchesCategory = p.category === "নেকলেস ও চোকার";
    else if (selectedCategoryId === "bridal") matchesCategory = p.category === "ব্রাইডাল সেট";
    else if (selectedCategoryId === "payal") matchesCategory = p.category === "পায়েল ও নূপুর";
    else if (selectedCategoryId === "nose-pins") matchesCategory = p.category === "নাকফুল ও নথ";
    else if (selectedCategoryId === "silk-hijab") matchesCategory = p.category === "প্রিমিয়াম সিল্ক হিজাব";
    else if (selectedCategoryId === "georgette-hijab") matchesCategory = p.category === "জর্জেট ও শিফন হিজাব";
    else if (selectedCategoryId === "cotton-hijab") matchesCategory = p.category === "কটন ডেইলি হিজাব";
    else if (selectedCategoryId === "khimar-hijab") matchesCategory = p.category === "খিমার ও ইনস্ট্যান্ট হিজাব";
    else if (selectedCategoryId === "hijab-pins") matchesCategory = p.category === "ম্যাগনেটিক পিন ও ব্রোচ";
    else if (selectedCategoryId === "inner-cap") matchesCategory = p.category === "ইনার ক্যাপ ও আন্ডারস্কার্ফ";
    else if (selectedCategoryId === "bedsheet") matchesCategory = p.category === "লাক্সারি বেডশিট ও চাদর";
    else if (selectedCategoryId === "curtains") matchesCategory = p.category === "ডিজাইনার পর্দা (Curtains)";
    else if (selectedCategoryId === "cushion-cover") matchesCategory = p.category === "কুশন কভার সেট";
    else {
      const matchedCat = storeCategories.find((c) => c.id === selectedCategoryId);
      if (matchedCat) {
        matchesCategory = Boolean(p.category === matchedCat.bn || (p.categoryEn && p.categoryEn === matchedCat.en));
      } else {
        matchesCategory = true;
      }
    }

    // 3. Search query match
    const q = searchQuery.toLowerCase().trim();
    const matchesSearch =
      !q ||
      p.title.toLowerCase().includes(q) ||
      (p.titleEn && p.titleEn.toLowerCase().includes(q)) ||
      p.category.toLowerCase().includes(q) ||
      (p.categoryEn && p.categoryEn.toLowerCase().includes(q));

    return matchesCategory && matchesSearch;
  });

  return (
    <div className="min-h-screen bg-[#0b1120] text-slate-100 flex flex-col font-sans transition-colors">
      {/* Top Header with Dowas Deal style Left Menu Drawer button */}
      <StoreHeader
        onOpenMenu={() => setDrawerMenuOpen(true)}
        onSearch={(q) => setSearchQuery(q)}
      />

      {/* Left Drawer Menu (Dowas Deal style Categories & Timeline) */}
      <LeftDrawerMenu
        isOpen={drawerMenuOpen}
        onClose={() => setDrawerMenuOpen(false)}
        categories={storeCategories}
        selectedDepartment={selectedDepartment}
        onSelectCategory={handleCategorySelect}
      />

      {/* Hero Banner — Full Width Auto-Rotating Image Slider (Dowas Deal style, Dynamic) */}
      <section
        className="relative w-full overflow-hidden bg-[#080d1a]"
        onMouseEnter={() => setSliderPaused(true)}
        onMouseLeave={() => setSliderPaused(false)}
      >
        {/* Slides */}
        <div className="relative w-full aspect-[16/6] sm:aspect-[21/7] max-h-[260px] sm:max-h-[300px]">
          {heroSlides.map((slide, idx) => (
            <div
              key={slide.id}
              className={`absolute inset-0 transition-opacity duration-700 ${idx === activeSlide ? "opacity-100 z-10" : "opacity-0 z-0"}`}
            >
              {slide.link ? (
                <a href={slide.link} className="block w-full h-full">
                  <img
                    src={slide.image}
                    alt={`Elegant Ingenue Banner ${idx + 1}`}
                    className="w-full h-full object-cover object-center"
                    draggable={false}
                  />
                </a>
              ) : (
                <img
                  src={slide.image}
                  alt={`Elegant Ingenue Banner ${idx + 1}`}
                  className="w-full h-full object-cover object-center"
                  draggable={false}
                />
              )}
            </div>
          ))}

          {/* Left / Right Arrows */}
          <button
            className="absolute left-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-black/50 hover:bg-black/70 text-white flex items-center justify-center backdrop-blur-sm border border-white/20 transition"
            onClick={() => setActiveSlide((p) => (p - 1 + heroSlides.length) % heroSlides.length)}
            aria-label="Previous"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
          </button>
          <button
            className="absolute right-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-black/50 hover:bg-black/70 text-white flex items-center justify-center backdrop-blur-sm border border-white/20 transition"
            onClick={() => setActiveSlide((p) => (p + 1) % heroSlides.length)}
            aria-label="Next"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
          </button>

          {/* Dot Indicators */}
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5">
            {heroSlides.map((_, idx) => (
              <button
                key={idx}
                onClick={() => setActiveSlide(idx)}
                className={`rounded-full transition-all duration-300 ${
                  idx === activeSlide
                    ? "w-6 h-2.5 bg-amber-400"
                    : "w-2.5 h-2.5 bg-white/50 hover:bg-white/80"
                }`}
                aria-label={`Slide ${idx + 1}`}
              />
            ))}
          </div>
        </div>
      </section>

      {/* Flash Deal Urgency Strip with Countdown Timer */}
      <section className="bg-[#0f172a] border-y border-slate-800 py-3.5 px-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-2">
            <Flame className="w-5 h-5 text-amber-400 animate-bounce" />
            <span className="text-xs sm:text-sm font-extrabold text-white">
              {isEn ? "Today's Mega Flash Deal — Ends in:" : "আজকের মেগা ফ্ল্যাশ ডিল — অফার শেষ হতে বাকি:"}
            </span>
          </div>

          <div className="flex items-center gap-2 font-mono font-black text-xs sm:text-sm">
            <div className="bg-[#1e293b] text-white border border-slate-700 px-2.5 py-1 rounded-lg shadow-sm">
              {String(timeLeft.hours).padStart(2, "0")}h
            </div>
            <span className="text-slate-400">:</span>
            <div className="bg-[#1e293b] text-white border border-slate-700 px-2.5 py-1 rounded-lg shadow-sm">
              {String(timeLeft.minutes).padStart(2, "0")}m
            </div>
            <span className="text-slate-400">:</span>
            <div
              className="text-white px-2.5 py-1 rounded-lg shadow-sm"
              style={{ background: colorScheme.gradient }}
            >
              {String(timeLeft.seconds).padStart(2, "0")}s
            </div>
          </div>
        </div>
      </section>

      {/* Dowas / Daraz Style Popular Categories Showcase */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-10 pb-2 w-full space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400/10 border border-amber-400/30 text-amber-300 text-xs font-bold mb-2 shadow-sm">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{isEn ? "Elegant Ingenue Popular Categories" : "জনপ্রিয় ক্যাটাগরি কালেকশন (Popular Categories)"}</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight font-serif">
              {isEn ? "Explore By Popular Categories" : "আপনার পছন্দের ক্যাটাগরি বেছে নিন"}
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 mt-1">
              {isEn
                ? "Handcrafted jewellery, premium hijabs, luxury bedsheets, curtains & cushion covers"
                : "আমেরিকান ডায়মন্ড কাট, চুড়ি, আংটি, ঝুমকা, হিজাব, লাক্সারি বেডশিট, পর্দা ও কুশন কভার"}
            </p>
          </div>

          {/* Department Quick Tabs */}
          <div className="flex items-center gap-2 bg-[#1e293b] p-1.5 rounded-2xl border border-slate-700/80 overflow-x-auto scrollbar-none self-start md:self-auto">
            {[
              { id: "all", bn: "সব ক্যাটাগরি", en: "All Categories" },
              { id: "jewellery", bn: "💍 গহনা", en: "💍 Jewellery" },
              { id: "hijab", bn: "🧕 হিজাব", en: "🧕 Hijabs" },
              { id: "home", bn: "🛏️ হোম ডেকোর", en: "🛏️ Home Decor" },
            ].map((tab) => {
              const isActive = selectedDepartment === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => {
                    setSelectedDepartment(tab.id as any);
                    setSelectedCategoryId("all");
                  }}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${isActive
                      ? "text-white shadow-lg"
                      : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/60"
                    }`}
                  style={isActive ? { background: colorScheme.gradient } : {}}
                >
                  <span>{isEn ? tab.en : tab.bn}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Categories Visual Cards Grid (Full Rectangular Image, No Circles - Dynamic) */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3.5 sm:gap-4">
          {storeCategories.filter((c) => c.id !== "all" && (selectedDepartment === "all" || c.department === selectedDepartment)).map((cat) => (
            <div
              key={cat.id}
              onClick={() => handleCategorySelect(cat.id, cat.department)}
              className="group relative bg-[#1e293b]/90 hover:bg-[#1e293b] rounded-2xl overflow-hidden border border-slate-700/80 hover:border-amber-400/50 shadow-md hover:shadow-xl transition-all duration-300 cursor-pointer flex flex-col transform hover:-translate-y-1"
            >
              {cat.badge && (
                <span
                  className="absolute top-2 right-2 text-[9px] font-black px-2 py-0.5 rounded-full text-white shadow-sm z-10"
                  style={{ background: colorScheme.gradient }}
                >
                  {isEn && cat.badgeEn ? cat.badgeEn : cat.badge}
                </span>
              )}

              {/* Full Rectangular Image */}
              <div className="relative w-full aspect-[4/3] sm:aspect-square overflow-hidden bg-slate-800">
                <img
                  src={cat.image}
                  alt={isEn ? cat.en : cat.bn}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent flex items-end p-2.5">
                  <div className="w-full">
                    <div className="text-xs sm:text-sm font-bold text-white group-hover:text-amber-300 transition-colors line-clamp-1">
                      {isEn ? cat.en : cat.bn}
                    </div>
                    <div className="text-[10px] text-amber-200/90 mt-0.5 font-medium">
                      {isEn ? `${cat.itemCount}+ Items` : `${cat.itemCount}+ আইটেম`}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

            {/* 💍 JEWELLERY TIMELINE BANNER (1st Timeline Image) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-10 pb-2 w-full">
        <div className="rounded-3xl overflow-hidden border-2 border-amber-400/40 bg-gradient-to-br from-[#1e293b] via-[#0f172a] to-[#0b1120] shadow-2xl">
          <div className="p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-800">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-400/10 border border-amber-400/30 text-amber-300 text-xs font-bold">
                <Sparkles className="w-3.5 h-3.5" />
                <span>{isEn ? "Jewelry Heritage Timeline" : "জুয়েলারি হেরিটেজ ও টাইমলাইন কালেকশন"}</span>
              </div>
              <h2 className="text-lg sm:text-xl font-black text-white font-serif tracking-wide">
                {isEn ? "Elegant Ingenue — Timeless Elegance: A Jewelry Journey" : "Elegant Ingenue — টাইমলেস এলিগ্যান্স: এ জুয়েলারি জার্নি"}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => handleCategorySelect("all", "jewellery")}
              className="px-4 py-2 rounded-xl bg-[#1e293b] hover:bg-slate-700 text-amber-300 border border-amber-400/40 text-xs font-bold transition flex items-center gap-1.5 shadow-sm"
            >
              <span>{isEn ? "Explore Jewellery" : "সব গহনা কালেকশন"}</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="relative w-full h-[320px] sm:h-[380px] overflow-hidden bg-black group">
            <img
              src="/timeline-jewelry.jpg"
              alt="Jewelry Timeline - Elegant Ingenue"
              className="w-full h-full object-cover object-center transition-transform duration-700 group-hover:scale-105"
            />
          </div>
        </div>
      </section>
{/* Top Selling Products — 3 Exclusive Hot Picks directly under Hero */}
      <section className="bg-gradient-to-b from-[#080d1a] to-[#0f172a] py-8 border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-400/10 border border-amber-400/30 text-amber-300 text-xs font-bold mb-1 shadow-sm">
                <Flame className="w-3.5 h-3.5 text-amber-400 animate-pulse" />
                <span>{isEn ? "Hot Best Sellers" : "টপ সেলিং প্রোডাক্টস (Top Selling Products)"}</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-black text-white font-serif tracking-wide">
                {isEn ? "Customer Favorite Highlights" : "গ্রাহকদের সবচেয়ে পছন্দের সেরা ৩টি গহনা"}
              </h2>
            </div>
            <div className="text-xs text-slate-400">
              {isEn ? "100% Guaranteed Quality · Instant Order" : "১০০% গ্যারান্টিযুক্ত কোয়ালিটি · দ্রুত অর্ডার করুন"}
            </div>
          </div>

          {/* 3 Top Selling Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {storeProducts.slice(0, 3).map((item, idx) => (
              <div
                key={item.id}
                className="group p-4 rounded-3xl bg-[#1e293b]/90 hover:bg-[#1e293b] backdrop-blur-xl border border-slate-700/80 hover:border-amber-400/50 shadow-xl transition-all duration-300 flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="relative aspect-square rounded-2xl overflow-hidden bg-slate-900 shadow-inner">
                    <img
                      src={item.image}
                      alt={isEn && item.titleEn ? item.titleEn : item.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    <span
                      className="absolute top-3 left-3 text-white text-[11px] font-black px-3 py-1 rounded-full shadow-lg"
                      style={{ background: colorScheme.gradient }}
                    >
                      {idx === 0 ? (isEn ? "TOP #1 BESTSELLER" : "টপ #১ বেস্টসেলার") : idx === 1 ? (isEn ? "TOP #2 TRENDING" : "টপ #২ ট্রেন্ডিং") : (isEn ? "TOP #3 MEGA DEAL" : "টপ #৩ মেগা ডিল")}
                    </span>
                    <span className="absolute top-3 right-3 bg-black/60 backdrop-blur-sm text-amber-300 text-[11px] font-bold px-2 py-0.5 rounded-lg border border-amber-400/30">
                      ★ {item.rating}
                    </span>
                  </div>

                  <div>
                    <div className="text-[11px] text-amber-400/90 font-bold uppercase tracking-wider">
                      {isEn && item.categoryEn ? item.categoryEn : item.category}
                    </div>
                    <h3 className="text-sm font-bold text-white line-clamp-2 mt-0.5 group-hover:text-amber-300 transition-colors">
                      {isEn && item.titleEn ? item.titleEn : item.title}
                    </h3>
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-700/60 mt-3 space-y-3">
                  <div className="flex items-baseline justify-between">
                    <div>
                      <span className="text-xl font-black text-amber-400">
                        ৳{item.price.toLocaleString()}
                      </span>
                      {item.regularPrice && (
                        <span className="text-xs text-slate-400 line-through ml-2">
                          ৳{item.regularPrice.toLocaleString()}
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] text-emerald-400 font-bold bg-emerald-950/60 border border-emerald-700/50 px-2 py-0.5 rounded-full">
                      {isEn ? "In Stock" : "স্টকে আছে"}
                    </span>
                  </div>

                  {/* Dual Action Buttons: Add to Cart & Order Now */}
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        handleInstantOrder({
                          id: item.id,
                          title: isEn && item.titleEn ? item.titleEn : item.title,
                          price: item.price,
                          regularPrice: item.regularPrice,
                          image: item.image,
                          selectedSize: isEn && item.sizesEn ? item.sizesEn[0] : item.sizes?.[0],
                          selectedColor: isEn && item.colorsEn ? item.colorsEn[0] : item.colors?.[0],
                        })
                      }
                      className="w-full py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs border border-slate-600 transition flex items-center justify-center gap-1.5 shadow-sm active:scale-95"
                    >
                      <ShoppingBag className="w-3.5 h-3.5 text-amber-400" />
                      <span>{isEn ? "Add to Cart" : "কার্টে যোগ"}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        handleInstantOrder({
                          id: item.id,
                          title: isEn && item.titleEn ? item.titleEn : item.title,
                          price: item.price,
                          regularPrice: item.regularPrice,
                          image: item.image,
                          selectedSize: isEn && item.sizesEn ? item.sizesEn[0] : item.sizes?.[0],
                          selectedColor: isEn && item.colorsEn ? item.colorsEn[0] : item.colors?.[0],
                        })
                      }
                      className="w-full py-2.5 px-3 rounded-xl text-white font-black text-xs shadow-md transition flex items-center justify-center gap-1.5 active:scale-95"
                      style={{ background: colorScheme.gradient }}
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{isEn ? "Order Now" : "অর্ডার করুন"}</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ========================================================================= */}
            {/* 🧕 HIJAB TIMELINE BANNER (2nd Timeline Image) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-10 pb-2 w-full">
        <div className="rounded-3xl overflow-hidden border-2 border-pink-400/40 bg-gradient-to-br from-[#1e293b] via-[#0f172a] to-[#0b1120] shadow-2xl">
          <div className="p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-800">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-pink-500/10 border border-pink-500/30 text-pink-300 text-xs font-bold">
                <span>🧕</span>
                <span>{isEn ? "Hijab Modest Timeline" : "হিজাব টাইমলাইন ও মোডেস্ট স্টাইল"}</span>
              </div>
              <h2 className="text-lg sm:text-xl font-black text-white font-serif tracking-wide">
                {isEn ? "Hijab Time Line — Elegant & Graceful Modest Wear" : "Hijab Time Line — এলিগ্যান্ট ও গ্রেসফুল হিজাব টাইমলাইন"}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => handleCategorySelect("all", "hijab")}
              className="px-4 py-2 rounded-xl bg-[#1e293b] hover:bg-slate-700 text-pink-300 border border-pink-500/40 text-xs font-bold transition flex items-center gap-1.5 shadow-sm"
            >
              <span>{isEn ? "Explore Hijabs" : "সব হিজাব দেখুন"}</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="relative w-full h-[290px] sm:h-[315px] overflow-hidden bg-black/60 group">
            <img
              src="/timeline-hijab.jpg"
              alt="Hijab Time Line - Elegant Ingenue"
              className="w-full h-full object-cover object-top transition-transform duration-700 group-hover:scale-105"
              style={{ objectPosition: "center 0%" }}
            />
          </div>
        </div>
      </section>
{/* 🧕 EXCLUSIVE HIJAB & MODEST COLLECTION (Dedicated Section)                */}
      {/* ========================================================================= */}
      <section id="hijab-collection-section" className="max-w-7xl mx-auto px-4 sm:px-6 pt-10 pb-4 w-full space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-pink-500/10 border border-pink-500/30 text-pink-300 text-xs font-bold mb-1 shadow-sm">
              <span>🧕</span>
              <span>{isEn ? "Premium Hijab & Modest Fashion" : "প্রিমিয়াম হিজাব ও মোডেস্ট কালেকশন"}</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-white font-serif tracking-wide">
              {isEn ? "Silk, Chiffon & Cotton Daily Hijabs" : "তুর্কি সিল্ক, বাবল শিফন ও কটন হিজাব"}
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 mt-1">
              {isEn
                ? "Breathable, non-slip luxury fabrics with magnetic pins and undercaps."
                : "সফট প্রিমিয়াম ফেব্রিক, নন-স্লিপ গ্রিপ এবং আকর্ষণীয় কালার কম্বো।"}
            </p>
          </div>

          <button
            type="button"
            onClick={() => handleCategorySelect("all", "hijab")}
            className="px-4 py-2 rounded-xl bg-[#1e293b] hover:bg-slate-700 text-pink-300 border border-pink-500/40 text-xs font-bold transition flex items-center gap-1.5 shadow-sm self-start sm:self-auto"
          >
            <span>{isEn ? "View All Hijabs" : "সব হিজাব দেখুন"}</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* 6 Hijabs Grid (Add to Cart Ready) */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5 sm:gap-4">
          {storeProducts.filter((p) => p.id.startsWith("h-")).map((item) => (
            <div
              key={item.id}
              className="group p-3 rounded-2xl bg-[#1e293b]/90 hover:bg-[#1e293b] border border-slate-700/80 hover:border-pink-400/50 shadow-lg hover:shadow-xl transition-all duration-300 flex flex-col justify-between"
            >
              <div className="space-y-2">
                <div className="relative aspect-square rounded-xl overflow-hidden bg-slate-800">
                  <img
                    src={item.image}
                    alt={isEn && item.titleEn ? item.titleEn : item.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  {item.isHot && (
                    <span className="absolute top-2 left-2 text-[9px] font-black px-2 py-0.5 rounded-full text-white bg-pink-600 shadow-md">
                      {isEn ? "HOT" : "হট"}
                    </span>
                  )}
                  <span className="absolute bottom-2 right-2 bg-black/60 backdrop-blur-sm text-pink-200 text-[10px] font-bold px-1.5 py-0.5 rounded border border-pink-400/30">
                    ★ {item.rating}
                  </span>
                </div>

                <div>
                  <div className="text-[10px] text-pink-400 font-semibold line-clamp-1">
                    {isEn && item.categoryEn ? item.categoryEn : item.category}
                  </div>
                  <h3 className="text-xs font-bold text-white line-clamp-2 mt-0.5 group-hover:text-pink-300 transition-colors">
                    {isEn && item.titleEn ? item.titleEn : item.title}
                  </h3>
                </div>
              </div>

              <div className="pt-2.5 border-t border-slate-700/60 mt-2 space-y-2">
                <div className="flex items-baseline justify-between">
                  <span className="text-sm font-black text-amber-400">৳{item.price.toLocaleString()}</span>
                  {item.regularPrice && (
                    <span className="text-[10px] text-slate-400 line-through">৳{item.regularPrice.toLocaleString()}</span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() =>
                    handleInstantOrder({
                      id: item.id,
                      title: isEn && item.titleEn ? item.titleEn : item.title,
                      price: item.price,
                      regularPrice: item.regularPrice,
                      image: item.image,
                      selectedSize: isEn && item.sizesEn ? item.sizesEn[0] : item.sizes?.[0],
                      selectedColor: isEn && item.colorsEn ? item.colorsEn[0] : item.colors?.[0],
                    })
                  }
                  className="w-full py-2 px-2.5 rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-bold text-[11px] shadow-sm transition flex items-center justify-center gap-1 active:scale-95"
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  <span>{isEn ? "Add to Cart" : "কার্টে যোগ করুন"}</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ========================================================================= */}
            {/* 🛏️ BEDSHEET TIMELINE BANNER (3rd Timeline Image) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-10 pb-2 w-full">
        <div className="rounded-3xl overflow-hidden border-2 border-indigo-400/40 bg-gradient-to-br from-[#1e293b] via-[#0f172a] to-[#0b1120] shadow-2xl">
          <div className="p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-slate-800">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/30 text-indigo-300 text-xs font-bold">
                <span>🛏️</span>
                <span>{isEn ? "Home & Bedding Timeline" : "বেডশিট ও হোম ডেকর টাইমলাইন"}</span>
              </div>
              <h2 className="text-lg sm:text-xl font-black text-white font-serif tracking-wide">
                {isEn ? "Bedsheet Collection — Dream Sweet, Sleep Better" : "Bedsheet Collection — কমফোর্ট ফর এ বেটার লাইফ"}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => handleCategorySelect("all", "home")}
              className="px-4 py-2 rounded-xl bg-[#1e293b] hover:bg-slate-700 text-indigo-300 border border-indigo-500/40 text-xs font-bold transition flex items-center gap-1.5 shadow-sm"
            >
              <span>{isEn ? "Explore Bedsheets" : "সব বেডশিট দেখুন"}</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="relative w-full h-[320px] sm:h-[380px] overflow-hidden bg-black group">
            <img
              src="/timeline-bedsheet.jpg"
              alt="Bedsheet Collection - Elegant Ingenue"
              className="w-full h-full object-cover object-center transition-transform duration-700 group-hover:scale-105"
            />
          </div>
        </div>
      </section>
{/* 🛏️ LUXURY HOME & LIVING — BEDSHEETS, CURTAINS, CUSHIONS (Dedicated)     */}
      {/* ========================================================================= */}
      <section id="bedsheet-collection-section" className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 pb-6 w-full space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/30 text-indigo-300 text-xs font-bold mb-1 shadow-sm">
              <span>🛏️</span>
              <span>{isEn ? "Home & Living — Bedding & Decor" : "লাক্সারি বেডশিট, পর্দা ও কুশন কভার"}</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-white font-serif tracking-wide">
              {isEn ? "Pure Cotton King Size Bedsheets & Curtains" : "১০০% পিওর কটন বেডশিট, থ্রিডি সাটিন ও পর্দা"}
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 mt-1">
              {isEn
                ? "King size bedsheets with pillow covers, blackout velvet curtains and embroidered cushions."
                : "কিং সাইজ বিছানার চাদর, বালিশের কভার, ভেলভেট পর্দা ও এমব্রয়ডারি কুশন কম্বো।"}
            </p>
          </div>

          <button
            type="button"
            onClick={() => handleCategorySelect("all", "home")}
            className="px-4 py-2 rounded-xl bg-[#1e293b] hover:bg-slate-700 text-indigo-300 border border-indigo-500/40 text-xs font-bold transition flex items-center gap-1.5 shadow-sm self-start sm:self-auto"
          >
            <span>{isEn ? "View All Home Decor" : "সব বেডশিট ও পর্দা দেখুন"}</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* 6 Bedsheets & Home Decor Grid (Add to Cart Ready) */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5 sm:gap-4">
          {storeProducts.filter((p) => p.id.startsWith("b-") || p.id.startsWith("c-") || p.id.startsWith("cc-")).map((item) => (
            <div
              key={item.id}
              className="group p-3 rounded-2xl bg-[#1e293b]/90 hover:bg-[#1e293b] border border-slate-700/80 hover:border-indigo-400/50 shadow-lg hover:shadow-xl transition-all duration-300 flex flex-col justify-between"
            >
              <div className="space-y-2">
                <div className="relative aspect-square rounded-xl overflow-hidden bg-slate-800">
                  <img
                    src={item.image}
                    alt={isEn && item.titleEn ? item.titleEn : item.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  {item.isHot && (
                    <span className="absolute top-2 left-2 text-[9px] font-black px-2 py-0.5 rounded-full text-white bg-indigo-600 shadow-md">
                      {isEn ? "HOT" : "হট"}
                    </span>
                  )}
                  <span className="absolute bottom-2 right-2 bg-black/60 backdrop-blur-sm text-indigo-200 text-[10px] font-bold px-1.5 py-0.5 rounded border border-indigo-400/30">
                    ★ {item.rating}
                  </span>
                </div>

                <div>
                  <div className="text-[10px] text-indigo-400 font-semibold line-clamp-1">
                    {isEn && item.categoryEn ? item.categoryEn : item.category}
                  </div>
                  <h3 className="text-xs font-bold text-white line-clamp-2 mt-0.5 group-hover:text-indigo-300 transition-colors">
                    {isEn && item.titleEn ? item.titleEn : item.title}
                  </h3>
                </div>
              </div>

              <div className="pt-2.5 border-t border-slate-700/60 mt-2 space-y-2">
                <div className="flex items-baseline justify-between">
                  <span className="text-sm font-black text-amber-400">৳{item.price.toLocaleString()}</span>
                  {item.regularPrice && (
                    <span className="text-[10px] text-slate-400 line-through">৳{item.regularPrice.toLocaleString()}</span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() =>
                    handleInstantOrder({
                      id: item.id,
                      title: isEn && item.titleEn ? item.titleEn : item.title,
                      price: item.price,
                      regularPrice: item.regularPrice,
                      image: item.image,
                      selectedSize: isEn && item.sizesEn ? item.sizesEn[0] : item.sizes?.[0],
                      selectedColor: isEn && item.colorsEn ? item.colorsEn[0] : item.colors?.[0],
                    })
                  }
                  className="w-full py-2 px-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-[11px] shadow-sm transition flex items-center justify-center gap-1 active:scale-95"
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  <span>{isEn ? "Add to Cart" : "কার্টে যোগ করুন"}</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Main Catalog Viewport */}
      <main id="products-section" className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 py-8 w-full space-y-6">
        {/* Category Pills Bar */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
          {CATEGORIES.filter((c) => selectedDepartment === "all" || c.department === "all" || c.department === selectedDepartment).map((cat) => {
            const isSelected = selectedCategoryId === cat.id;
            const label = isEn ? cat.en : cat.bn;
            return (
              <button
                key={cat.id}
                onClick={() => setSelectedCategoryId(cat.id)}
                className={`px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap transition-all shadow-sm ${isSelected
                  ? "text-white shadow-md transform scale-105"
                  : "bg-[#1e293b] text-slate-300 border border-slate-700 hover:border-slate-500"
                  }`}
                style={isSelected ? { background: colorScheme.gradient } : {}}
              >
                {label}
              </button>
            );
          })}
        </div>

        {/* Section Heading */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div>
            <h2 className="text-lg sm:text-xl font-black text-white">
              {isEn
                ? (CATEGORIES.find((c) => c.id === selectedCategoryId)?.en || "All Collections")
                : (CATEGORIES.find((c) => c.id === selectedCategoryId)?.bn || "সব কালেকশন")}
            </h2>
            <p className="text-xs text-slate-400">
              {isEn
                ? `${filteredProducts.length} Premium items available`
                : `${filteredProducts.length} টি প্রিমিয়াম পণ্য পাওয়া গেছে`}
            </p>
          </div>

          <div className="text-xs text-slate-400 font-medium hidden sm:block">
            {isEn ? "Cash on Delivery · Free Exchange" : "ক্যাশ অন ডেলিভারি · ফ্রি রিটার্ন"}
          </div>
        </div>

        {/* Products Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
          {filteredProducts.map((p) => (
            <ProductCard key={p.id} product={p} onInstantOrder={handleInstantOrder} />
          ))}
        </div>

        {/* Facebook Official Photo Gallery & Unboxing Showcase */}
        <div className="pt-8 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-slate-800 pb-3">
            <div>
              <div className="inline-flex items-center gap-2 text-xs font-bold text-amber-400 mb-1">
                <img
                  src="/elegant-ingenue-logo.jpg"
                  alt="Elegant Ingenue"
                  className="w-4 h-4 rounded-full object-cover"
                />
                <span>
                  {isEn
                    ? "Facebook Photo Album & Live Unboxing Showcase"
                    : "ফেসবুক ফটো অ্যালবাম ও লাইভ আনবক্সিং গ্যালারি"}
                </span>
              </div>
              <h3 className="text-xl font-black text-white font-serif">
                {isEn ? "Live Collections from Facebook" : "আমাদের ফেসবুক পেজের রিয়েল কালেকশন"}
              </h3>
              <p className="text-xs text-slate-400">
                {isEn
                  ? "Real photos and customer reviews trusted by 106,000+ jewellery lovers"
                  : "১০৬,০০০+ ফলোয়ারদের পছন্দের সব এক্সক্লুসিভ গহনার আসল ছবি ও ভিডিও রিভিউ"}
              </p>
            </div>

            <a
              href="https://www.facebook.com/elegantingenue/photos"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#1877F2] hover:bg-blue-600 text-white font-bold text-xs shadow-md transition self-start sm:self-auto"
            >
              <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
              </svg>
              <span>{isEn ? "View Photos on Facebook" : "সব ফটো ফেসবুকে দেখুন"}</span>
            </a>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
            {(dynamicGallery?.length ? dynamicGallery : [
              {
                id: "g-1",
                title: isEn ? "Bridal Kundan Mega Set" : "ব্রাইডাল কুন্দন মেগা সেট",
                caption: isEn ? "18K Gold Plated with Velvet Box" : "১৮K গোল্ড প্লেটিং ও ভেলভেট বক্স",
                img: "https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?auto=format&fit=crop&w=600&q=80",
              },
              {
                id: "g-2",
                title: isEn ? "American Diamond Bracelet" : "অ্যামেরিকান ডায়মন্ড ব্রেসলেট",
                caption: isEn ? "Waterproof Anti-Tarnish Crystal" : "ওয়াটারপ্রুফ অ্যান্টি-টার্নিশ ক্রিস্টাল",
                img: "https://images.unsplash.com/photo-1611591475870-07e0544fbb8b?auto=format&fit=crop&w=600&q=80",
              },
              {
                id: "g-3",
                title: isEn ? "Rani Haar & Polki Choker" : "রানি হার ও পোলকি চোকার",
                caption: isEn ? "Wedding & Party Special Combo" : "বিয়ে ও পার্টি স্পেশাল কম্বো",
                img: "https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?auto=format&fit=crop&w=600&q=80",
              },
              {
                id: "g-4",
                title: isEn ? "Sweetwater Pearl Drop Jhumka" : "সুইটওয়াটার পার্ল ড্রপ ঝুমকা",
                caption: isEn ? "Handcrafted Finish & Lightweight" : "হ্যান্ডক্রাফটেড ফিনিশ ও লাইটওয়েট",
                img: "https://images.unsplash.com/photo-1630019852942-f89202989a59?auto=format&fit=crop&w=600&q=80",
              },
              {
                id: "g-5",
                title: isEn ? "Solitaire Royal Finger Ring" : "সলিশ্যার রয়্যাল ফিঙ্গার রিং",
                caption: isEn ? "Adjustable Luxury Zircon Finish" : "এডজাস্টেবল লাক্সারি জিরকন ফিনিশ",
                img: "https://images.unsplash.com/photo-1605100804763-247f67b3557e?auto=format&fit=crop&w=600&q=80",
              },
              {
                id: "g-6",
                title: isEn ? "Kundan Bridal Payal Pair" : "কুন্দন ব্রাইডাল পায়েল জোড়া",
                caption: isEn ? "Traditional Antique Gold Plated" : "ট্রেডিশনাল অ্যান্টিক গোল্ড প্লেটেড",
                img: "https://images.unsplash.com/photo-1544441893-675973e31985?auto=format&fit=crop&w=600&q=80",
              },
            ]).map((photo, i) => (
              <a
                key={photo.id || i}
                href="https://www.facebook.com/elegantingenue/photos"
                target="_blank"
                rel="noopener noreferrer"
                className="group relative rounded-2xl overflow-hidden aspect-square border border-slate-700/80 bg-[#1e293b] shadow-md hover:border-amber-400/50 transition-all"
              >
                <img
                  src={photo.img}
                  alt={photo.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent p-3 flex flex-col justify-end text-white">
                  <div className="text-xs font-bold truncate group-hover:text-amber-300 transition-colors">
                    {photo.title}
                  </div>
                  <div className="text-[10px] text-slate-300 truncate">{photo.caption}</div>
                </div>
              </a>
            ))}
          </div>
        </div>

        {/* Trust Badges Showcase Section */}
        <div className="pt-10">
          <div className="bg-[#1e293b] rounded-3xl p-6 sm:p-8 border border-slate-700/80 shadow-md grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="flex items-center gap-3.5">
              <div
                className="w-12 h-12 rounded-2xl flex items-center justify-center text-white shrink-0 shadow-md"
                style={{ background: colorScheme.gradient }}
              >
                <Truck className="w-6 h-6" />
              </div>
              <div>
                <div className="text-xs font-bold text-white">
                  {isEn ? "Nationwide Delivery" : "সারা দেশে ডেলিভারি"}
                </div>
                <div className="text-[11px] text-slate-400">
                  {isEn ? "Cash on delivery in 24 to 72 hours" : "২৪ থেকে ৭২ ঘণ্টার মধ্যে ক্যাশ অন ডেলিভারি"}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3.5">
              <div
                className="w-12 h-12 rounded-2xl flex items-center justify-center text-white shrink-0 shadow-md"
                style={{ background: colorScheme.gradient }}
              >
                <ShieldCheck className="w-6 h-6" />
              </div>
              <div>
                <div className="text-xs font-bold text-white">
                  {isEn ? "100% Quality Guaranteed" : "১০০% কোয়ালিটি গ্যারান্টি"}
                </div>
                <div className="text-[11px] text-slate-400">
                  {isEn ? "Inspect parcel before making payment" : "পণ্য দেখে চেক করে টাকা পরিশোধের সুযোগ"}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3.5">
              <div
                className="w-12 h-12 rounded-2xl flex items-center justify-center text-white shrink-0 shadow-md"
                style={{ background: colorScheme.gradient }}
              >
                <RefreshCcw className="w-6 h-6" />
              </div>
              <div>
                <div className="text-xs font-bold text-white">
                  {isEn ? "7 Days Easy Exchange" : "৭ দিনে সহজ এক্সচেঞ্জ"}
                </div>
                <div className="text-[11px] text-slate-400">
                  {isEn ? "Hassle-free replacement if unsatisfied" : "পছন্দ না হলে কোনো ঝামেলা ছাড়াই পরিবর্তন"}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3.5">
              <div
                className="w-12 h-12 rounded-2xl flex items-center justify-center text-white shrink-0 shadow-md"
                style={{ background: colorScheme.gradient }}
              >
                <PhoneCall className="w-6 h-6" />
              </div>
              <div>
                <div className="text-xs font-bold text-white">
                  {isEn ? "24/7 Customer Support" : "২৪/৭ কাস্টমার সাপোর্ট"}
                </div>
                <div className="text-[11px] text-slate-400">
                  {isEn ? "Direct call or WhatsApp anytime" : "যে কোনো প্রয়োজনে সরাসরি ফোন বা হোয়াটসঅ্যাপ"}
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* 1-Click Direct Order Modal */}
      <OneClickOrderModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        product={activeProduct}
      />

      {/* Mobile Sticky Floating Action Bar */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#080d1a]/95 backdrop-blur-md border-t border-slate-800 p-2.5 flex items-center gap-2 shadow-2xl">
        <a
          href="tel:+8801611712060"
          className="flex-1 py-2.5 px-2 rounded-xl bg-[#1e293b] hover:bg-slate-700 text-slate-200 font-bold text-xs flex items-center justify-center gap-1.5 transition border border-slate-700"
        >
          <PhoneCall className="w-3.5 h-3.5 text-orange-400" />
          <span>{isEn ? "Call Us" : "কল করুন"}</span>
        </a>

        <a
          href="https://wa.me/8801611712060"
          target="_blank"
          rel="noopener noreferrer"
          className="flex-1 py-2.5 px-2 rounded-xl text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-sm transition"
          style={{ backgroundColor: "#25D366" }}
        >
          <MessageCircle className="w-3.5 h-3.5" />
          <span>WhatsApp</span>
        </a>

        <button
          type="button"
          onClick={() =>
            handleInstantOrder({
              id: SAMPLE_PRODUCTS[0].id,
              title: isEn && SAMPLE_PRODUCTS[0].titleEn ? SAMPLE_PRODUCTS[0].titleEn : SAMPLE_PRODUCTS[0].title,
              price: SAMPLE_PRODUCTS[0].price,
              regularPrice: SAMPLE_PRODUCTS[0].regularPrice,
              image: SAMPLE_PRODUCTS[0].image,
            })
          }
          className="flex-[1.5] py-2.5 px-3 rounded-xl text-white font-black text-xs flex items-center justify-center gap-1.5 shadow-lg transition"
          style={{ background: colorScheme.gradient }}
        >
          <ShoppingBag className="w-3.5 h-3.5" />
          <span>{isEn ? "Add to Cart" : "কার্টে যোগ করুন"}</span>
        </button>
      </div>

      {/* Store Footer */}
      <footer className="mt-16 bg-[#080d1a] border-t border-slate-800 py-8 px-4 text-center text-xs text-slate-400 space-y-3 pb-24 md:pb-8">
        <div className="flex items-center justify-center gap-3">
          <img
            src="/elegant-ingenue-logo.jpg"
            alt="Elegant Ingenue Logo"
            className="w-10 h-10 rounded-full object-cover border-2 border-amber-400/50 shadow-md"
          />
          <div className="text-left leading-tight">
            <div className="font-extrabold text-base text-slate-200 tracking-wider font-serif">
              ELEGANT INGENUE
            </div>
            <div className="text-[10px] text-amber-400/90 font-medium tracking-wider uppercase">
              {isEn ? "Handcrafted Luxury Jewellery & Adornments" : "হ্যান্ডক্রাফটেড লাক্সারি জুয়েলারি কালেকশন"}
            </div>
          </div>
        </div>
        <div className="flex items-center justify-center gap-4 text-xs flex-wrap">
          <a
            href="https://www.facebook.com/elegantingenue"
            target="_blank"
            rel="noopener noreferrer"
            className="text-amber-400 hover:text-amber-300 font-bold flex items-center gap-1.5 transition"
          >
            <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
              <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
            </svg>
            <span>facebook.com/elegantingenue</span>
          </a>
          <span className="text-slate-600">•</span>
          <a href="tel:+8801611712060" className="hover:underline font-bold text-slate-200">
            {isEn ? "Helpline: 01611-712060" : "হেল্পলাইন: 01611-712060"}
          </a>
          <span className="text-slate-600">•</span>
          <span>{isEn ? "Dhaka, Bangladesh (Nationwide Cash on Delivery)" : "ঢাকা, বাংলাদেশ (সারা দেশে ক্যাশ অন ডেলিভারি)"}</span>
        </div>
        <div className="text-[11px] text-slate-500 pt-1">
          {isEn
            ? "© 2026 Elegant Ingenue. All Rights Reserved. Handcrafted Premium Jewellery & Bridal Fashion Bangladesh."
            : "© ২০২৬ Elegant Ingenue. সর্বস্বত্ব সংরক্ষিত। হ্যান্ডক্রাফটেড প্রিমিয়াম জুয়েলারি ও ব্রাইডাল ফ্যাশন।"}
        </div>
      </footer>
    </div>
  );
}
