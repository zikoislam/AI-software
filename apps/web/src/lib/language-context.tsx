"use client";

import React, { createContext, useContext, useEffect, useState } from "react";

export type Language = "en" | "bn";

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  toggleLanguage: () => void;
  t: (key: string, fallback?: string) => string;
}

const translations: Record<Language, Record<string, string>> = {
  en: {
    // Navigation
    "Overview": "Overview",
    "Orders & Risk": "Orders & Risk",
    "Incomplete Orders": "Incomplete Orders",
    "Live Inbox": "Live Inbox",
    "Product Manager": "Product Manager",
    "Coupons & Offers": "Coupons & Offers",
    "Catalog & Stock": "Catalog & Stock",
    "Couriers & Labels": "Couriers & Labels",
    "MFS Payments": "MFS Payments",
    "Due Manager": "Due Manager",
    "Reviews & Ratings": "Reviews & Ratings",
    "Analytics & Audit": "Analytics & Audit",
    "Settings > Channels": "Settings & Channels",

    // Header & User Card
    "Search orders by Order #, phone or name... (Enter)": "Search orders by Order #, phone or name... (Enter)",
    "Auto-polling": "Auto-polling",
    "Tenant": "Tenant",
    "Dispatch Orders": "Dispatch Orders",
    "Sign Out": "Sign Out",
    "SaaS Merchant Active": "SaaS Merchant Active",
    "Ops Notifications": "Ops Notifications",
    "Close": "Close",
    "All clear — no pending orders or unmatched MFS receipts.": "All clear — no pending orders or unmatched MFS receipts.",

    // General Controls
    "English": "English",
    "Bangla": "বাংলা",
    "Light Mode": "Light Mode",
    "Dark Mode": "Dark Mode",
    "Filter": "Filter",
    "Export": "Export",
    "Status": "Status",
    "Save": "Save",
    "Cancel": "Cancel",
  },
  bn: {
    // Navigation
    "Overview": "ড্যাশবোর্ড / ওভারভিউ",
    "Orders & Risk": "অর্ডার ও ফ্রড গার্ড",
    "Incomplete Orders": "ইনকমপ্লিট অর্ডার",
    "Live Inbox": "লাইভ ইনবক্স",
    "Product Manager": "প্রোডাক্ট ম্যানেজার",
    "Coupons & Offers": "কুপন ও অফার",
    "Catalog & Stock": "ক্যাটালগ ও স্টক",
    "Couriers & Labels": "কুরিয়ার ও লেবেল",
    "MFS Payments": "MFS পেমেন্ট",
    "Due Manager": "বকেয়া খাতা",
    "Reviews & Ratings": "রিভিউ ও রেটিং",
    "Analytics & Audit": "লাভ-ক্ষতি ও অ্যানালিটিক্স",
    "Settings > Channels": "সেটিংস ও চ্যানেল",

    // Header & User Card
    "Search orders by Order #, phone or name... (Enter)": "অর্ডার নং, ফোন বা নাম দিয়ে খুঁজুন... (Enter)",
    "Auto-polling": "অটো-সিঙ্ক",
    "Tenant": "মার্চেন্ট",
    "Dispatch Orders": "অর্ডার ডিসপ্যাচ",
    "Sign Out": "লগআউট",
    "SaaS Merchant Active": "সিস্টেম রানিং ও একটিভ",
    "Ops Notifications": "অপারেশন নোটিফিকেশন",
    "Close": "বন্ধ করুন",
    "All clear — no pending orders or unmatched MFS receipts.": "সব ঠিক আছে — কোনো পেন্ডিং অর্ডার বা অমিল MFS নেই।",

    // General Controls
    "English": "English",
    "Bangla": "বাংলা",
    "Light Mode": "লাইট মোড",
    "Dark Mode": "ডার্ক মোড",
    "Filter": "ফিল্টার",
    "Export": "এক্সপোর্ট",
    "Status": "স্ট্যাটাস",
    "Save": "সংরক্ষণ",
    "Cancel": "বাতিল",
  },
};

const LanguageContext = createContext<LanguageContextType>({
  language: "en",
  setLanguage: () => {},
  toggleLanguage: () => {},
  t: (key: string, fallback?: string) => fallback || key,
});

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<Language>("en");

  useEffect(() => {
    try {
      const stored = localStorage.getItem("fcommerce_lang") as Language | null;
      if (stored === "en" || stored === "bn") {
        setLanguageState(stored);
      }
    } catch {
      // Local storage not available or SSR
    }
  }, []);

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
    try {
      localStorage.setItem("fcommerce_lang", lang);
    } catch {
      // ignore
    }
  };

  const toggleLanguage = () => {
    const nextLang = language === "en" ? "bn" : "en";
    setLanguage(nextLang);
  };

  const t = (key: string, fallback?: string): string => {
    const dict = translations[language];
    if (dict && dict[key]) {
      return dict[key];
    }
    return fallback !== undefined ? fallback : key;
  };

  return (
    <LanguageContext.Provider value={{ language, setLanguage, toggleLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
