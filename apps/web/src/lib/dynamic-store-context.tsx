"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import { ProductItem } from "@/components/storefront/product-card";
import { DrawerCategory } from "@/components/storefront/left-drawer-menu";

export interface HeroSlide {
  id: string;
  image: string;
  link?: string;
}

export interface HeroBannerData {
  titleBn: string;
  titleEn: string;
  highlightBn: string;
  highlightEn: string;
  descriptionBn: string;
  descriptionEn: string;
  backgroundImage: string;
  featuredProductId: string;
  slides: HeroSlide[];
}

export interface TimelineData {
  image: string;
  titleBn: string;
  titleEn: string;
  subtitleBn: string;
  subtitleEn: string;
  milestones: Array<{
    date: string;
    title: string;
    desc: string;
  }>;
}

export interface GalleryItem {
  id: string;
  title: string;
  titleEn: string;
  caption: string;
  captionEn: string;
  img: string;
}


export interface PrimaryNavItem {
  id: string;
  labelBn: string;
  labelEn: string;
  badge?: string;
  target?: string;
}

export interface MenuCategorySubItem {
  id: string;
  name: string;
  nameBn: string;
}

export interface MenuCategoryGroup {
  id: string;
  title: string;
  titleBn: string;
  highlight?: boolean;
  items: MenuCategorySubItem[];
}

export interface MenuPolicyItem {
  id: string;
  label: string;
  labelBn: string;
  title: string;
  content: string;
}

export interface DrawerMenuData {
  primaryNavItems: PrimaryNavItem[];
  categorySections: MenuCategoryGroup[];
  infoPolicies: MenuPolicyItem[];
}

export interface DynamicStoreState {
  heroBanner: HeroBannerData;
  timeline: TimelineData;
  categories: DrawerCategory[];
  products: ProductItem[];
  galleryItems: GalleryItem[];
  drawerMenu: DrawerMenuData;
}

const STORAGE_KEY = "ELEGANT_INGENUE_STORE_CONFIG_V1";

export const DEFAULT_HERO_BANNER: HeroBannerData = {
  titleBn: "হ্যান্ডক্রাফটেড প্রিমিয়াম",
  titleEn: "Handcrafted Luxury",
  highlightBn: "জুয়েলারি ও ব্রাইডাল",
  highlightEn: "Jewellery & Bridal",
  descriptionBn:
    "১৮ ক্যারেট লং-লাস্টিং গোল্ড প্লেটিং, এন্টি-টার্নিশ ক্রিস্টাল ও জিরকন ফিনিশিং। প্রতিটি অর্ডারের সাথে পাচ্ছেন এক্সক্লুসিভ ভেলভেট গিফট বক্স। সারা দেশে ডেলিভারি ম্যানের সামনে দেখে পেমেন্ট করুন।",
  descriptionEn:
    "18K long-lasting gold plating, anti-tarnish crystals, and luxury zircon finishing. Every order includes an exclusive velvet gift box. Cash on delivery nationwide with open-box verification.",
  backgroundImage:
    "https://images.unsplash.com/photo-1515562141207-7a88fb7ce338?auto=format&fit=crop&w=1600&q=80",
  featuredProductId: "j-01",
  slides: [
    {
      id: "slide-1",
      image: "/elegant-ingenue-timeline.jpg",
      link: "#products-section",
    },
    {
      id: "slide-2",
      image: "https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?auto=format&fit=crop&w=1600&q=80",
      link: "#products-section",
    },
    {
      id: "slide-3",
      image: "https://images.unsplash.com/photo-1599643477877-530eb83abc8e?auto=format&fit=crop&w=1600&q=80",
      link: "#products-section",
    },
    {
      id: "slide-4",
      image: "https://images.unsplash.com/photo-1584917865442-de89df76afd3?auto=format&fit=crop&w=1600&q=80",
      link: "#products-section",
    },
  ],
};

export const DEFAULT_TIMELINE: TimelineData = {
  image: "/elegant-ingenue-timeline.jpg",
  titleBn: "Elegant Ingenue — টাইমলেস এলিগ্যান্স: এ জুয়েলারি জার্নি",
  titleEn: "Elegant Ingenue — Timeless Elegance: A Jewelry Journey",
  subtitleBn: "আমাদের লঞ্চ কালেকশন থেকে অ্যানিভার্সারি রেডিয়েন্স পর্যন্ত বিশেষ মাইলফলক টাইমলাইন",
  subtitleEn: "Explore our milestones from the launch collection to anniversary radiance",
  milestones: [
    { date: "Sept 2023", title: "Launch Collection", desc: "Delicate pieces & gold finishes" },
    { date: "Nov 2023", title: "Diwali Glow", desc: "Festive royal earrings & bala" },
    { date: "Jan 2024", title: "New Beginnings", desc: "Minimalist zircon necklace edit" },
    { date: "Mar 2024", title: "Wedding Edit", desc: "Elaborate uncut polki bridal set" },
    { date: "May 2024", title: "Summer Sparkles", desc: "Colorful crystal tennis bracelets" },
    { date: "Current 2026", title: "Anniversary Radiance", desc: "Statement earrings & layered jewelry" },
  ],
};

export const DEFAULT_CATEGORIES: DrawerCategory[] = [
  {
    id: "diamond-cut",
    department: "jewellery",
    bn: "ডায়মন্ড কাট জুয়েলারি",
    en: "Diamond Cut Jewellery",
    image: "https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?auto=format&fit=crop&w=400&q=80",
    badge: "হট ডিল",
    badgeEn: "Hot Deal",
    itemCount: 12,
  },
  {
    id: "bangles",
    department: "jewellery",
    bn: "চুড়ি ও বালা",
    en: "Bangles & Bala",
    image: "https://images.unsplash.com/photo-1611591475870-07e0544fbb8b?auto=format&fit=crop&w=400&q=80",
    badge: "বেস্ট সেলার",
    badgeEn: "Best Seller",
    itemCount: 18,
  },
  {
    id: "earrings",
    department: "jewellery",
    bn: "কানের দুল ও ঝুমকা",
    en: "Earrings & Jhumkas",
    image: "https://images.unsplash.com/photo-1630019852942-f89202989a59?auto=format&fit=crop&w=400&q=80",
    badge: "জনপ্রিয়",
    badgeEn: "Popular",
    itemCount: 24,
  },
  {
    id: "rings",
    department: "jewellery",
    bn: "ফিঙ্গার রিং / আংটি",
    en: "Finger Rings",
    image: "https://images.unsplash.com/photo-1605100804763-247f67b3557e?auto=format&fit=crop&w=400&q=80",
    itemCount: 15,
  },
  {
    id: "necklace",
    department: "jewellery",
    bn: "নেকলেস ও চোকার",
    en: "Necklaces & Chokers",
    image: "https://images.unsplash.com/photo-1599643477877-530eb83abc8e?auto=format&fit=crop&w=400&q=80",
    badge: "এক্সক্লুসিভ",
    badgeEn: "Exclusive",
    itemCount: 14,
  },
  {
    id: "bridal",
    department: "jewellery",
    bn: "ব্রাইডাল সেট",
    en: "Bridal Sets",
    image: "https://images.unsplash.com/photo-1544441893-675973e31985?auto=format&fit=crop&w=400&q=80",
    badge: "রয়্যাল",
    badgeEn: "Royal",
    itemCount: 8,
  },
  {
    id: "payel",
    department: "jewellery",
    bn: "পায়েল ও নূপুর",
    en: "Payal & Anklets",
    image: "https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?auto=format&fit=crop&w=400&q=80",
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

export const DEFAULT_GALLERY_ITEMS: GalleryItem[] = [
  {
    id: "g-1",
    title: "ব্রাইডাল কুন্দন মেগা সেট",
    titleEn: "Bridal Kundan Mega Set",
    caption: "১৮K গোল্ড প্লেটিং ও ভেলভেট বক্স",
    captionEn: "18K Gold Plated with Velvet Box",
    img: "https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?auto=format&fit=crop&w=600&q=80",
  },
  {
    id: "g-2",
    title: "অ্যামেরিকান ডায়মন্ড ব্রেসলেট",
    titleEn: "American Diamond Bracelet",
    caption: "ওয়াটারপ্রুফ অ্যান্টি-টার্নিশ ক্রিস্টাল",
    captionEn: "Waterproof Anti-Tarnish Crystal",
    img: "https://images.unsplash.com/photo-1611591475870-07e0544fbb8b?auto=format&fit=crop&w=600&q=80",
  },
  {
    id: "g-3",
    title: "রানি হার ও পোলকি চোকার",
    titleEn: "Rani Haar & Polki Choker",
    caption: "বিয়ে ও পার্টি স্পেশাল কম্বো",
    captionEn: "Wedding & Party Special Combo",
    img: "https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?auto=format&fit=crop&w=600&q=80",
  },
  {
    id: "g-4",
    title: "সুইটওয়াটার পার্ল ড্রপ ঝুমকা",
    titleEn: "Sweetwater Pearl Drop Jhumka",
    caption: "হ্যান্ডক্রাফটেড ফিনিশ ও লাইটওয়েট",
    captionEn: "Handcrafted Finish & Lightweight",
    img: "https://images.unsplash.com/photo-1630019852942-f89202989a59?auto=format&fit=crop&w=600&q=80",
  },
  {
    id: "g-5",
    title: "সলিশ্যার রয়্যাল ফিঙ্গার রিং",
    titleEn: "Solitaire Royal Finger Ring",
    caption: "এডজাস্টেবল লাক্সারি জিরকন ফিনিশ",
    captionEn: "Adjustable Luxury Zircon Finish",
    img: "https://images.unsplash.com/photo-1605100804763-247f67b3557e?auto=format&fit=crop&w=600&q=80",
  },
  {
    id: "g-6",
    title: "কুন্দন ব্রাইডাল পায়েল জোড়া",
    titleEn: "Kundan Bridal Payal Pair",
    caption: "ট্রেডিশনাল অ্যান্টিক গোল্ড প্লেটেড",
    captionEn: "Traditional Antique Gold Plated",
    img: "https://images.unsplash.com/photo-1544441893-675973e31985?auto=format&fit=crop&w=600&q=80",
  },
];

export const DEFAULT_PRODUCTS: ProductItem[] = [
  {
    id: "j-01",
    title: "রয়েল কুন্দন ও আনকাট পোলকি ব্রাইডাল চোকার নেকলেস সেট (নেকলেস + কানের দুল + টিকলি)",
    titleEn: "Royal Kundan & Uncut Polki Bridal Choker Set (Necklace + Earrings + Tikli)",
    category: "ডায়মন্ড কাট জুয়েলারি",
    categoryEn: "Diamond Cut Jewellery",
    price: 1850,
    regularPrice: 2650,
    image: "https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?auto=format&fit=crop&w=800&q=80",
    rating: 5.0,
    reviewCount: 168,
    isHot: true,
    colors: ["১৮K অ্যান্টিক গোল্ড প্লেটেড", "রোজ গোল্ড জিরকন", "প্লাটিনাম সিলভার"],
    colorsEn: ["18K Antique Gold Plated", "Rose Gold Zircon", "Platinum Silver"],
    sizes: ["ফুল ব্রাইডাল সেট", "শুধুমাত্র চোকার", "কানের দুল ও টিকলি জোড়া"],
    sizesEn: ["Full Bridal Set", "Choker Only", "Earrings & Tikli Pair"],
  },
  {
    id: "j-02",
    title: "রোজ গোল্ড সলিটায়ার আনকাট ডায়মন্ড কাট অ্যাডজাস্টেবল ফিঙ্গার রিং",
    titleEn: "Rose Gold Solitaire Uncut Diamond Cut Adjustable Ring",
    category: "ফিঙ্গার রিং / আংটি",
    categoryEn: "Finger Rings",
    price: 550,
    regularPrice: 850,
    image: "https://images.unsplash.com/photo-1605100804763-247f67b3557e?auto=format&fit=crop&w=800&q=80",
    rating: 4.9,
    reviewCount: 94,
    isHot: true,
    colors: ["রোজ গোল্ড", "ক্লাসিক সিলভার", "গোল্ড প্লেটেড"],
    colorsEn: ["Rose Gold", "Classic Silver", "Gold Plated"],
    sizes: ["ফ্রি সাইজ (অ্যাডজাস্টেবল)", "সাইজ ১৬ (ছোট)", "সাইজ ১৮ (মাঝারি)"],
    sizesEn: ["Free Size (Adjustable)", "Size 16 (Small)", "Size 18 (Medium)"],
  },
  {
    id: "j-03",
    title: "অ্যান্টিক গোল্ড প্লেটেড ময়ূর ময়ূরী কারুকাজ ট্র্যাডিশনাল ঝুমকা জোড়া",
    titleEn: "Antique Gold Plated Traditional Peacock Motif Jhumka Pair",
    category: "কানের দুল ও ঝুমকা",
    categoryEn: "Earrings & Jhumkas",
    price: 650,
    regularPrice: 950,
    image: "https://images.unsplash.com/photo-1630019852942-f89202989a59?auto=format&fit=crop&w=800&q=80",
    rating: 4.8,
    reviewCount: 112,
    colors: ["ম্যাট গোল্ড", "চকচকে গোল্ড", "অ্যান্টিক ব্রাশ"],
    colorsEn: ["Matte Gold", "Glossy Gold", "Antique Brush"],
    sizes: ["স্ট্যান্ডার্ড সাইজ"],
    sizesEn: ["Standard Size"],
  },
  {
    id: "j-04",
    title: "লাক্সারি আমেরিকান ডায়মন্ড (AD) মাইক্রোপেভ ব্যাঙ্গেলস চুড়ি জোড়া",
    titleEn: "Luxury American Diamond (AD) Micro-pave Bangles Pair",
    category: "চুড়ি ও বালা",
    categoryEn: "Bangles & Bala",
    price: 1150,
    regularPrice: 1650,
    image: "https://images.unsplash.com/photo-1611591475870-07e0544fbb8b?auto=format&fit=crop&w=800&q=80",
    rating: 5.0,
    reviewCount: 82,
    isHot: true,
    colors: ["হোয়াইট গোল্ড", "হলুদ গোল্ড"],
    colorsEn: ["White Gold", "Yellow Gold"],
    sizes: ["২.৪ ইঞ্চি", "২.৬ ইঞ্চি", "২.৮ ইঞ্চি"],
    sizesEn: ["2.4 Inch", "2.6 Inch", "2.8 Inch"],
  },
  {
    id: "j-05",
    title: "রাজকীয় মীনাকারি ও কুন্দন ব্রাইডাল রানী হার লংলাইন নেকলেস",
    titleEn: "Royal Meenakari & Kundan Bridal Rani Haar Longline Necklace",
    category: "নেকলেস ও চোকার",
    categoryEn: "Necklaces & Chokers",
    price: 2450,
    regularPrice: 3450,
    image: "https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?auto=format&fit=crop&w=800&q=80",
    rating: 4.9,
    reviewCount: 65,
    colors: ["রয়েল রেড ও গোল্ড", "পান্না গ্রিন ও গোল্ড"],
    colorsEn: ["Royal Red & Gold", "Emerald Green & Gold"],
    sizes: ["স্ট্যান্ডার্ড লংলাইন"],
    sizesEn: ["Standard Longline"],
  },
  {
    id: "j-06",
    title: "কুন্দন ক্রিস্টাল ফ্লোরাল কাজ করা ব্রাইডাল নূপুর / পায়েল জোড়া",
    titleEn: "Kundan Crystal Floral Handcrafted Bridal Payal Anklet Pair",
    category: "পায়েল ও নূপুর",
    categoryEn: "Payal & Anklets",
    price: 850,
    regularPrice: 1250,
    image: "https://images.unsplash.com/photo-1544441893-675973e31985?auto=format&fit=crop&w=800&q=80",
    rating: 4.8,
    reviewCount: 47,
    colors: ["গোল্ড প্লেটেড"],
    colorsEn: ["Gold Plated"],
    sizes: ["১০.৫ ইঞ্চি (অ্যাডজাস্টেবল)"],
    sizesEn: ["10.5 Inch (Adjustable)"],
  },
  {
    id: "h-01",
    title: "প্রিমিয়াম তুর্কি সিল্ক সাটিন লাক্সারি হিজাব (পিওর সফট ফিনিশ)",
    titleEn: "Premium Turkish Silk Satin Luxury Hijab (Pure Soft Finish)",
    category: "প্রিমিয়াম সিল্ক হিজাব",
    categoryEn: "Silk Hijabs",
    price: 590,
    regularPrice: 850,
    image: "https://images.unsplash.com/photo-1584917865442-de89df76afd3?auto=format&fit=crop&w=800&q=80",
    rating: 4.9,
    reviewCount: 142,
    isHot: true,
    colors: ["রোজ শ্যাম্পেন", "ডাস্টি ব্লু", "এমারেল্ড গ্রিন", "চকলেট ব্রাউন"],
    colorsEn: ["Rose Champagne", "Dusty Blue", "Emerald Green", "Chocolate Brown"],
    sizes: ["৭৫ x ১৮০ সেমি (ফুল কভারেজ)"],
    sizesEn: ["75 x 180 cm (Full Coverage)"],
  },
  {
    id: "h-02",
    title: "বাবল শিফন প্রিমিয়াম ডেইলি হিজাব (অ্যান্টি-স্লিপ ফ্যাব্রিক)",
    titleEn: "Bubble Chiffon Premium Daily Hijab (Anti-Slip Fabric)",
    category: "জর্জেট ও শিফন হিজাব",
    categoryEn: "Georgette & Chiffon",
    price: 450,
    regularPrice: 650,
    image: "https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?auto=format&fit=crop&w=800&q=80",
    rating: 4.8,
    reviewCount: 96,
    colors: ["ব্ল্যাক", "অলিভ", "মেরুন", "পিচ"],
    colorsEn: ["Black", "Olive", "Maroon", "Peach"],
    sizes: ["৭০ x ১৮০ সেমি"],
    sizesEn: ["70 x 180 cm"],
  },
  {
    id: "b-01",
    title: "১০০% পিওর কটন কিং সাইজ লাক্সারি বেডশিট ও ২ টি বালিশের কভার সেট",
    titleEn: "100% Pure Cotton King Size Luxury Bedsheet with 2 Pillow Covers",
    category: "লাক্সারি বেডশিট ও চাদর",
    categoryEn: "Luxury Bedsheets",
    price: 1450,
    regularPrice: 2150,
    image: "https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?auto=format&fit=crop&w=800&q=80",
    rating: 5.0,
    reviewCount: 118,
    isHot: true,
    colors: ["রয়েল ফ্লোরাল ব্লু", "ম্যাট গোল্ড বেইজ", "ল্যাভেন্ডার ড্রিম"],
    colorsEn: ["Royal Floral Blue", "Matte Gold Beige", "Lavender Dream"],
    sizes: ["কিং সাইজ (৭.৫ x ৮.৫ ফিট)"],
    sizesEn: ["King Size (7.5 x 8.5 Feet)"],
  },
];


export const DEFAULT_DRAWER_MENU: DrawerMenuData = {
  primaryNavItems: [
    {
      id: "home",
      labelBn: "Home",
      labelEn: "Home",
      target: "top",
    },
    {
      id: "new-product",
      labelBn: "New Product",
      labelEn: "New Product",
      target: "products-section",
      badge: "NEW",
    },
    {
      id: "offer",
      labelBn: "Offer",
      labelEn: "Offer",
      target: "products-section",
      badge: "HOT",
    },
    {
      id: "all-categories",
      labelBn: "All Categories",
      labelEn: "All Categories",
      target: "products-section",
    },
    {
      id: "sitemap",
      labelBn: "Category List Sitemap",
      labelEn: "Category List Sitemap",
      target: "brand-timeline-section",
    },
    {
      id: "all-brands",
      labelBn: "All Brands",
      labelEn: "All Brands",
      target: "brand-timeline-section",
    },
  ],
  categorySections: [
    {
      id: "jewellery",
      title: "Jewellery Collection",
      titleBn: "জুয়েলারি কালেকশন",
      items: [
        { id: "diamond-cut", name: "Diamond Cut Jewellery", nameBn: "ডায়মন্ড কাট জুয়েলারি" },
        { id: "bangles", name: "Bangles & Bala", nameBn: "চুড়ি ও বালা" },
        { id: "earrings", name: "Earrings & Jhumkas", nameBn: "কানের দুল ও ঝুমকা" },
        { id: "rings", name: "Finger Rings", nameBn: "ফিঙ্গার রিং / আংটি" },
        { id: "necklace", name: "Necklaces & Chokers", nameBn: "নেকলেস ও চোকার" },
        { id: "bridal", name: "Bridal Sets", nameBn: "ব্রাইডাল সেট" },
        { id: "payel", name: "Payal & Anklets", nameBn: "পায়েল ও নূপুর" },
        { id: "nose-pins", name: "Nose Pins", nameBn: "নাকফুল ও নথ" },
      ],
    },
    {
      id: "women-fashion",
      title: "Women's Fashion & Hijabs",
      titleBn: "উইমেন্স ফ্যাশন ও হিজাব",
      items: [
        { id: "silk-hijab", name: "Premium Silk Hijab", nameBn: "প্রিমিয়াম সিল্ক হিজাব" },
        { id: "georgette-hijab", name: "Georgette & Chiffon", nameBn: "জর্জেট ও শিফন হিজাব" },
        { id: "cotton-hijab", name: "Cotton Daily Hijab", nameBn: "কটন ডেইলি হিজাব" },
        { id: "khimar-hijab", name: "Instant & Khimar", nameBn: "খিমার ও ইনস্ট্যান্ট হিজাব" },
        { id: "inner-cap", name: "INNER (ইনার ক্যাপ)", nameBn: "ইনার ক্যাপ" },
        { id: "hijab-pins", name: "ADD ONs (Magnetic Pins)", nameBn: "ম্যাগনেটিক পিন ও ব্রোচ" },
      ],
    },
    {
      id: "home-living",
      title: "Home & Living",
      titleBn: "হোম অ্যান্ড লিভিং",
      items: [
        { id: "bedsheet", name: "Shirting Cotton BedSheet", nameBn: "শার্টিং কটন বেডশিট" },
        { id: "bedsheet-combo", name: "BEDSHEET COMBO SET", nameBn: "বেডশিট কম্বো সেট" },
        { id: "super-twill", name: "Super Twill Bedsheet-King Size", nameBn: "সুপার টুইল বেডশিট-কিং সাইজ" },
        { id: "digital-3d", name: "Digital 3D Printed Satin Cotton Bedsheet", nameBn: "ডিজিটাল থ্রিডি প্রিন্টেড বেডশিট" },
        { id: "curtains", name: "Curtains", nameBn: "ডিজাইনার পর্দা" },
        { id: "cushion-cover", name: "Cushion Cover Set", nameBn: "কুশন কভার সেট" },
        { id: "rug", name: "Rug", nameBn: "লাক্সারি রাগ ও কার্পেট" },
      ],
    },
  ],
  infoPolicies: [
    {
      id: "contact",
      label: "Contact",
      labelBn: "Contact / যোগাযোগ",
      title: "Contact Us — Elegant Ingenue",
      content:
        "Helpline: +8801611712060\nWhatsApp: +8801611712060\nFacebook: https://www.facebook.com/elegantingenue\nAddress: Dhaka, Bangladesh\nCustomer Support: 24/7 Available nationwide.",
    },
    {
      id: "vision",
      label: "Vision",
      labelBn: "Vision / রূপকল্প",
      title: "Our Vision",
      content:
        "To become Bangladesh's most trusted luxury brand for handcrafted jewellery, premium adornments, and lifestyle essentials, offering authentic 18K gold plating with complete customer trust.",
    },
    {
      id: "mission",
      label: "Mission",
      labelBn: "Mission / লক্ষ্য",
      title: "Our Mission",
      content:
        "Provide open-box cash-on-delivery inspection, top-tier anti-tarnish craftsmanship, and 100% genuine parcel verification to every jewellery and home decor enthusiast across all 64 districts.",
    },
    {
      id: "privacy",
      label: "Privacy policy",
      labelBn: "Privacy Policy / গোপনীয়তা নীতি",
      title: "Privacy Policy",
      content:
        "Your privacy is our priority. We never sell or share customer contact numbers or addresses. Data is strictly used for order fulfillment, courier delivery, and customer care inquiries.",
    },
    {
      id: "delivery",
      label: "Delivery Policy",
      labelBn: "Delivery Policy / ডেলিভারি পলিসি",
      title: "Delivery Policy",
      content:
        "Inside Dhaka: ৳70 (Delivery in 24–48 hours)\nOutside Dhaka: ৳130 (Delivery in 48–72 hours via Steadfast/Pathao)\nPayment: 100% Cash on delivery. Inspect parcel before payment.",
    },
    {
      id: "helpline",
      label: "Helpline",
      labelBn: "Helpline / হেল্পলাইন",
      title: "Customer Care Helpline",
      content:
        "Call our direct support line: 01611-712060 or message us directly on WhatsApp (+8801611712060) anytime for order tracking or assistance.",
    },
    {
      id: "terms",
      label: "Terms and condition",
      labelBn: "Terms and Condition / শর্তাবলী",
      title: "Terms and Conditions",
      content:
        "1. Customers may inspect parcels in front of the courier delivery agent.\n2. Genuine handcrafted articles made with durability standards.\n3. Return immediately if mismatched before making final delivery payment.",
    },
  ],
};

interface DynamicStoreContextType {
  state: DynamicStoreState;
  updateHeroBanner: (banner: Partial<HeroBannerData>) => void;
  addHeroSlide: (slide: HeroSlide) => void;
  updateHeroSlide: (id: string, updated: Partial<HeroSlide>) => void;
  deleteHeroSlide: (id: string) => void;
  updateTimeline: (timeline: Partial<TimelineData>) => void;
  updateCategory: (id: string, updated: Partial<DrawerCategory>) => void;
  addCategory: (cat: DrawerCategory) => void;
  deleteCategory: (id: string) => void;
  updateProduct: (id: string, updated: Partial<ProductItem>) => void;
  addProduct: (product: ProductItem) => void;
  deleteProduct: (id: string) => void;
  updateGalleryItem: (id: string, updated: Partial<GalleryItem>) => void;
  addGalleryItem: (item: GalleryItem) => void;
  deleteGalleryItem: (id: string) => void;
  updateDrawerMenu: (menu: Partial<DrawerMenuData>) => void;
  updatePrimaryNavItem: (id: string, updated: Partial<PrimaryNavItem>) => void;
  updateCategorySectionTitle: (groupId: string, titleBn: string, titleEn: string) => void;
  updateCategorySubItem: (groupId: string, itemId: string, nameBn: string, nameEn: string) => void;
  updatePolicyItem: (id: string, updated: Partial<MenuPolicyItem>) => void;
  resetToDefaults: () => void;
}

const DynamicStoreContext = createContext<DynamicStoreContextType | undefined>(undefined);

export function DynamicStoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<DynamicStoreState>({
    heroBanner: DEFAULT_HERO_BANNER,
    timeline: DEFAULT_TIMELINE,
    categories: DEFAULT_CATEGORIES,
    products: DEFAULT_PRODUCTS,
    galleryItems: DEFAULT_GALLERY_ITEMS,
    drawerMenu: DEFAULT_DRAWER_MENU,
  });

  // Load from LocalStorage on mount
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        setState((prev) => ({
          heroBanner: { ...prev.heroBanner, ...(parsed.heroBanner || {}) },
          timeline: { ...prev.timeline, ...(parsed.timeline || {}) },
          categories: parsed.categories?.length ? parsed.categories : prev.categories,
          products: parsed.products?.length ? parsed.products : prev.products,
          galleryItems: parsed.galleryItems?.length ? parsed.galleryItems : prev.galleryItems,
          drawerMenu: parsed.drawerMenu || prev.drawerMenu || DEFAULT_DRAWER_MENU,
        }));
      }
    } catch (e) {
      console.warn("Could not load dynamic store config from localStorage", e);
    }
  }, []);

  const saveState = (newState: DynamicStoreState) => {
    setState(newState);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(newState));
    } catch (e) {
      console.error("Failed to persist store config", e);
    }
  };

  const updateHeroBanner = (banner: Partial<HeroBannerData>) => {
    saveState({
      ...state,
      heroBanner: { ...state.heroBanner, ...banner },
    });
  };

  const addHeroSlide = (slide: HeroSlide) => {
    saveState({
      ...state,
      heroBanner: { ...state.heroBanner, slides: [...(state.heroBanner.slides || []), slide] },
    });
  };

  const updateHeroSlide = (id: string, updated: Partial<HeroSlide>) => {
    saveState({
      ...state,
      heroBanner: {
        ...state.heroBanner,
        slides: (state.heroBanner.slides || []).map((s) => (s.id === id ? { ...s, ...updated } : s)),
      },
    });
  };

  const deleteHeroSlide = (id: string) => {
    saveState({
      ...state,
      heroBanner: {
        ...state.heroBanner,
        slides: (state.heroBanner.slides || []).filter((s) => s.id !== id),
      },
    });
  };

  const updateTimeline = (timeline: Partial<TimelineData>) => {
    saveState({
      ...state,
      timeline: { ...state.timeline, ...timeline },
    });
  };

  const updateCategory = (id: string, updated: Partial<DrawerCategory>) => {
    saveState({
      ...state,
      categories: state.categories.map((c) => (c.id === id ? { ...c, ...updated } : c)),
    });
  };

  const addCategory = (cat: DrawerCategory) => {
    saveState({
      ...state,
      categories: [...state.categories, cat],
    });
  };

  const deleteCategory = (id: string) => {
    saveState({
      ...state,
      categories: state.categories.filter((c) => c.id !== id),
    });
  };

  const updateProduct = (id: string, updated: Partial<ProductItem>) => {
    saveState({
      ...state,
      products: state.products.map((p) => (p.id === id ? { ...p, ...updated } : p)),
    });
  };

  const addProduct = (prod: ProductItem) => {
    saveState({
      ...state,
      products: [prod, ...state.products],
    });
  };

  const deleteProduct = (id: string) => {
    saveState({
      ...state,
      products: state.products.filter((p) => p.id !== id),
    });
  };

  const updateGalleryItem = (id: string, updated: Partial<GalleryItem>) => {
    saveState({
      ...state,
      galleryItems: state.galleryItems.map((g) => (g.id === id ? { ...g, ...updated } : g)),
    });
  };

  const addGalleryItem = (item: GalleryItem) => {
    saveState({
      ...state,
      galleryItems: [...state.galleryItems, item],
    });
  };

  const deleteGalleryItem = (id: string) => {
    saveState({
      ...state,
      galleryItems: state.galleryItems.filter((g) => g.id !== id),
    });
  };


  const updateDrawerMenu = (menu: Partial<DrawerMenuData>) => {
    saveState({
      ...state,
      drawerMenu: { ...state.drawerMenu, ...menu },
    });
  };

  const updatePrimaryNavItem = (id: string, updated: Partial<PrimaryNavItem>) => {
    saveState({
      ...state,
      drawerMenu: {
        ...state.drawerMenu,
        primaryNavItems: state.drawerMenu.primaryNavItems.map((item) =>
          item.id === id ? { ...item, ...updated } : item
        ),
      },
    });
  };

  const updateCategorySectionTitle = (groupId: string, titleBn: string, titleEn: string) => {
    saveState({
      ...state,
      drawerMenu: {
        ...state.drawerMenu,
        categorySections: state.drawerMenu.categorySections.map((group) =>
          group.id === groupId ? { ...group, titleBn, title: titleEn } : group
        ),
      },
    });
  };

  const updateCategorySubItem = (groupId: string, itemId: string, nameBn: string, nameEn: string) => {
    saveState({
      ...state,
      drawerMenu: {
        ...state.drawerMenu,
        categorySections: state.drawerMenu.categorySections.map((group) => {
          if (group.id !== groupId) return group;
          return {
            ...group,
            items: group.items.map((sub) =>
              sub.id === itemId ? { ...sub, nameBn, name: nameEn } : sub
            ),
          };
        }),
      },
    });
  };

  const updatePolicyItem = (id: string, updated: Partial<MenuPolicyItem>) => {
    saveState({
      ...state,
      drawerMenu: {
        ...state.drawerMenu,
        infoPolicies: state.drawerMenu.infoPolicies.map((p) =>
          p.id === id ? { ...p, ...updated } : p
        ),
      },
    });
  };

  const resetToDefaults = () => {
    const defaults = {
      heroBanner: DEFAULT_HERO_BANNER,
      timeline: DEFAULT_TIMELINE,
      categories: DEFAULT_CATEGORIES,
      products: DEFAULT_PRODUCTS,
      galleryItems: DEFAULT_GALLERY_ITEMS,
      drawerMenu: DEFAULT_DRAWER_MENU,
    };
    saveState(defaults);
  };

  return (
    <DynamicStoreContext.Provider
      value={{
        state,
        updateHeroBanner,
        addHeroSlide,
        updateHeroSlide,
        deleteHeroSlide,
        updateTimeline,
        updateCategory,
        addCategory,
        deleteCategory,
        updateProduct,
        addProduct,
        deleteProduct,
        updateGalleryItem,
        addGalleryItem,
        deleteGalleryItem,
        updateDrawerMenu,
        updatePrimaryNavItem,
        updateCategorySectionTitle,
        updateCategorySubItem,
        updatePolicyItem,
        resetToDefaults,
      }}
    >
      {children}
    </DynamicStoreContext.Provider>
  );
}

export function useDynamicStore() {
  const context = useContext(DynamicStoreContext);
  if (!context) {
    throw new Error("useDynamicStore must be used within a DynamicStoreProvider");
  }
  return context;
}
