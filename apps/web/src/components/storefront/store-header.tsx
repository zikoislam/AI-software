"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useBrandColor } from "@/lib/brand-color-context";
import { useLanguage } from "@/lib/language-context";
import { useTheme } from "@/lib/theme-context";
import { ColorSwitcherPill } from "./color-switcher-pill";
import {
  Search,
  ShoppingCart,
  PhoneCall,
  MessageCircle,
  Sun,
  Moon,
  Globe,
  Truck,
  ShieldCheck,
  User,
  LayoutDashboard,
  Menu,
} from "lucide-react";

interface StoreHeaderProps {
  cartCount?: number;
  onOpenCart?: () => void;
  onOpenMenu?: () => void;
  onSearch?: (term: string) => void;
}

export function StoreHeader({ cartCount = 0, onOpenCart, onOpenMenu, onSearch }: StoreHeaderProps) {
  const { colorScheme } = useBrandColor();
  const { language, toggleLanguage, t } = useLanguage();
  const { theme, toggleTheme } = useTheme();
  const [searchTerm, setSearchTerm] = useState("");

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (onSearch) onSearch(searchTerm);
  };

  return (
    <header className="w-full shrink-0 z-40 sticky top-0 shadow-sm transition-colors">
      {/* Top Dowas Deal Announcement Strip */}
      <div
        className="text-white text-xs py-1.5 px-4 font-medium transition-colors"
        style={{ background: colorScheme.gradient }}
      >
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4 flex-wrap text-[11px] sm:text-xs">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1 font-semibold">
              <Truck className="w-3.5 h-3.5" />
              <span>{language === "bn" ? "সারা দেশে ক্যাশ অন ডেলিভারি" : "Cash on Delivery Nationwide"}</span>
            </span>
            <span className="hidden md:inline text-white/70">•</span>
            <span className="hidden md:flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{language === "bn" ? "পণ্য দেখে মূল্য পরিশোধের সুযোগ" : "Inspect parcel before payment"}</span>
            </span>
          </div>

          <div className="flex items-center gap-4 ml-auto">
            <a
              href="tel:+8801611712060"
              className="flex items-center gap-1 hover:underline font-bold"
            >
              <PhoneCall className="w-3 h-3" />
              <span>01611-712060</span>
            </a>
            <a
              href="https://www.facebook.com/elegantingenue"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 bg-[#1877F2]/80 hover:bg-[#1877F2] px-2.5 py-0.5 rounded-full transition text-[11px] font-semibold text-white shadow-sm"
              title="Follow on Facebook"
            >
              <svg className="w-3 h-3 fill-current" viewBox="0 0 24 24">
                <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
              </svg>
              <span>Facebook</span>
            </a>
            <a
              href="https://wa.me/8801611712060"
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:flex items-center gap-1 bg-white/20 hover:bg-white/30 px-2 py-0.5 rounded-full transition"
            >
              <MessageCircle className="w-3 h-3" />
              <span>WhatsApp</span>
            </a>
            <Link
              href="/dashboard"
              className="hidden lg:flex items-center gap-1 bg-black/20 hover:bg-black/30 px-2.5 py-0.5 rounded-full transition font-semibold"
            >
              <LayoutDashboard className="w-3 h-3" />
              <span>{language === "bn" ? "মার্চেন্ট প্যানেল" : "Merchant Ops"}</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Main Navigation Bar (Titanium Dark Slate) */}
      <div className="bg-[#0f172a] border-b border-slate-800 transition-colors">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3 md:gap-6">
          {/* Left Menu Trigger Button (Dowas Deal style) & Brand */}
          <div className="flex items-center gap-3">
            {onOpenMenu && (
              <button
                type="button"
                onClick={onOpenMenu}
                className="p-2 sm:px-3 sm:py-2 rounded-xl bg-[#1e293b] hover:bg-slate-700 text-slate-200 hover:text-white border border-slate-700 flex items-center gap-1.5 transition shadow-sm active:scale-95 group"
                title={language === "bn" ? "ক্যাটাগরি মেনু খুলুন" : "Open Categories Menu"}
                aria-label="Open Left Menu"
              >
                <Menu className="w-5 h-5 text-amber-400 group-hover:rotate-90 transition-transform duration-200" />
                <span className="text-xs font-bold hidden sm:inline">
                  {language === "bn" ? "মেনু" : "Menu"}
                </span>
              </button>
            )}

            {/* Brand Logo matching Elegant Ingenue Luxury Jewellery */}
            <Link href="/" className="flex items-center gap-2.5 sm:gap-3 shrink-0 group">
              <img
                src="/elegant-ingenue-logo.jpg"
                alt="Elegant Ingenue"
                className="w-10 h-10 sm:w-11 sm:h-11 rounded-full object-cover shadow-lg border-2 border-amber-400/40 transition-transform group-hover:scale-105"
              />
              <div className="leading-tight">
                <div className="font-extrabold text-sm sm:text-lg tracking-wider text-white flex items-center gap-1 font-serif">
                  <span>ELEGANT</span>
                  <span style={{ color: colorScheme.primary }}>INGENUE</span>
                </div>
                <div className="text-[9px] sm:text-[10px] text-amber-300/90 font-medium tracking-wider uppercase">
                  Luxury Jewellery & Adornments
                </div>
              </div>
            </Link>
          </div>

          {/* Search Bar */}
          <form
            onSubmit={handleSearchSubmit}
            className="flex-1 max-w-lg hidden sm:block relative"
          >
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-2.5 pointer-events-none" />
            <input
              type="search"
              placeholder={language === "bn" ? "নেকলেস, কানের দুল, চুড়ি, আংটি বা ব্রাইডাল সেট খুঁজুন..." : "Search necklaces, earrings, bangles, rings..."}
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                if (onSearch) onSearch(e.target.value);
              }}
              className="w-full pl-10 pr-4 py-2 text-xs bg-[#1e293b] border border-slate-700/80 rounded-full focus:outline-none focus:ring-2 transition text-slate-100 placeholder-slate-400 font-medium"
              style={{ "--tw-ring-color": colorScheme.ring } as React.CSSProperties}
            />
          </form>

          {/* Right Action Elements */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            {/* Color Swatch Picker */}
            <ColorSwitcherPill />

            {/* Language Switcher */}
            <button
              type="button"
              onClick={toggleLanguage}
              className="p-1.5 sm:px-2.5 sm:py-1.5 rounded-full text-xs font-bold border border-slate-700/80 bg-[#1e293b] hover:bg-slate-700 text-slate-200 flex items-center gap-1.5 transition shadow-sm"
              title={language === "en" ? "বাংলা ভাষায় দেখুন" : "Switch to English"}
            >
              <Globe className="w-3.5 h-3.5" style={{ color: colorScheme.primary }} />
              <div className="flex items-center text-[11px] font-black tracking-wider">
                <span className={language === "en" ? "text-amber-400 font-extrabold" : "text-slate-400"}>EN</span>
                <span className="text-slate-600 mx-0.5">/</span>
                <span className={language === "bn" ? "text-amber-400 font-extrabold" : "text-slate-400"}>বাং</span>
              </div>
            </button>

            {/* Dark/Light Switcher */}
            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 rounded-full border border-slate-700/80 bg-[#1e293b] hover:bg-slate-700 text-amber-400 transition"
              title={theme === "dark" ? "Light Mode" : "Dark Mode"}
            >
              {theme === "dark" ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5 text-slate-400" />}
            </button>

            {/* Direct WhatsApp Callout Pill */}
            <a
              href="https://wa.me/8801611712060?text=Hello%20Elegant%20Ingenue%2C%20I%20want%20to%20know%20about%20jewellery"
              target="_blank"
              rel="noopener noreferrer"
              className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold text-white shadow-sm transition"
              style={{ backgroundColor: "#25D366" }}
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>WhatsApp</span>
            </a>

            {/* Cart Trigger Button */}
            {onOpenCart && (
              <button
                type="button"
                onClick={onOpenCart}
                className="relative p-2 rounded-full text-white shadow-md transition transform active:scale-95"
                style={{ background: colorScheme.gradient }}
                aria-label="Shopping Cart"
              >
                <ShoppingCart className="w-4 h-4" />
                {cartCount > 0 && (
                  <span className="absolute -top-1 -right-1 bg-white text-slate-900 font-black text-[10px] w-5 h-5 rounded-full flex items-center justify-center shadow-md">
                    {cartCount}
                  </span>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
