"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useBrandColor } from "@/lib/brand-color-context";
import { useLanguage } from "@/lib/language-context";
import { useDynamicStore, DEFAULT_DRAWER_MENU } from "@/lib/dynamic-store-context";
import {
  X,
  Home,
  Sparkles,
  Tag,
  Grid,
  Bookmark,
  Layers,
  ChevronRight,
  ChevronDown,
  PhoneCall,
  MessageCircle,
  Eye,
  ShieldCheck,
  Truck,
  FileText,
  HelpCircle,
  Info,
  CheckCircle2,
  ExternalLink,
} from "lucide-react";

export interface DrawerCategory {
  id: string;
  department: "all" | "jewellery" | "hijab" | "home";
  bn: string;
  en: string;
  image: string;
  badge?: string;
  badgeEn?: string;
  itemCount: number;
}

interface LeftDrawerMenuProps {
  isOpen: boolean;
  onClose: () => void;
  categories: DrawerCategory[];
  selectedDepartment: "all" | "jewellery" | "hijab" | "home";
  onSelectCategory: (categoryId: string, dept?: "all" | "jewellery" | "hijab" | "home") => void;
}

export function LeftDrawerMenu({
  isOpen,
  onClose,
  categories,
  selectedDepartment,
  onSelectCategory,
}: LeftDrawerMenuProps) {
  const { colorScheme } = useBrandColor();
  const { language } = useLanguage();
  const isEn = language === "en";

  // Accordion state for categories
  const [openSection, setOpenSection] = useState<string | null>("jewellery");
  const [infoModal, setInfoModal] = useState<{ title: string; content: string } | null>(null);

  if (!isOpen) return null;

  const toggleSection = (sec: string) => {
    setOpenSection((prev) => (prev === sec ? null : sec));
  };

  const handleCategoryClick = (catId: string, dept: "all" | "jewellery" | "hijab" | "home") => {
    onSelectCategory(catId, dept);
    onClose();
  };

  const handleNavClick = (targetId?: string) => {
    onClose();
    if (targetId) {
      const el = document.getElementById(targetId);
      if (el) el.scrollIntoView({ behavior: "smooth" });
    }
  };

  const { state: dynamicState } = useDynamicStore();
  const drawerConfig = dynamicState.drawerMenu || DEFAULT_DRAWER_MENU;

  const getNavIcon = (id: string) => {
    switch (id) {
      case "home":
        return Home;
      case "new-product":
        return Sparkles;
      case "offer":
        return Tag;
      case "all-categories":
        return Grid;
      case "sitemap":
        return Bookmark;
      case "all-brands":
        return Layers;
      default:
        return Sparkles;
    }
  };

  const getNavAction = (item: any) => {
    return () => {
      onClose();
      if (item.target === "top" || item.id === "home") {
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else if (item.id === "all-categories") {
        onSelectCategory("all", "all");
        handleNavClick("products-section");
      } else if (item.target) {
        handleNavClick(item.target);
      } else {
        handleNavClick("products-section");
      }
    };
  };

  // Dynamic menu items configured from Dashboard
  const primaryNavItems = (drawerConfig.primaryNavItems || DEFAULT_DRAWER_MENU.primaryNavItems).map((item) => ({
    ...item,
    icon: getNavIcon(item.id),
    action: getNavAction(item),
  }));

  const categorySections = drawerConfig.categorySections || DEFAULT_DRAWER_MENU.categorySections;
  const infoPolicies = drawerConfig.infoPolicies || DEFAULT_DRAWER_MENU.infoPolicies;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden font-sans">
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="fixed inset-0 bg-black/75 backdrop-blur-xs transition-opacity duration-300 animate-in fade-in"
      />

      <div className="fixed inset-y-0 left-0 max-w-full flex">
        {/* Titanium Charcoal Slate Canvas styled with iPhone 17 Pro Sunset Orange */}
        <div className="w-80 sm:w-96 bg-[#0f172a] text-slate-100 shadow-2xl flex flex-col border-r border-slate-800 transform transition-transform duration-300 ease-in-out animate-in slide-in-from-left">
          
          {/* Top Brand Logo & Close Button (Sunset Orange Accented) */}
          <div
            className="p-4 border-b border-orange-500/30 flex items-center justify-between shrink-0 shadow-md text-white"
            style={{ background: colorScheme.gradient }}
          >
            <Link href="/" onClick={onClose} className="flex items-center gap-2.5">
              <img
                src="/elegant-ingenue-logo.jpg"
                alt="Elegant Ingenue"
                className="w-10 h-10 rounded-full object-cover border-2 border-white/60 shadow-md"
              />
              <div className="leading-tight">
                <div className="font-black text-sm tracking-wider text-white font-serif">
                  ELEGANT INGENUE
                </div>
                <div className="text-[10px] text-white/90 font-bold uppercase tracking-wider">
                  Luxury Jewellery & Deals
                </div>
              </div>
            </Link>

            {/* iPhone 17 Pro Orange Close Button */}
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-lg bg-black/30 hover:bg-black/50 text-white flex items-center justify-center shadow-md transition active:scale-90 border border-white/20"
              aria-label="Close menu"
              title="Close"
            >
              <X className="w-4 h-4 stroke-[2.5]" />
            </button>
          </div>

          {/* Scrollable Body */}
          <div className="flex-1 overflow-y-auto divide-y divide-slate-800 text-[13px] font-medium text-slate-200 scrollbar-thin">
            
            {/* Primary Nav List (Home, New Product, Offer, All Categories, Category List Sitemap, All Brands) */}
            <div className="py-2 bg-[#0c1322]">
              {primaryNavItems.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={item.action}
                    className="w-full px-4 py-2.5 flex items-center justify-between text-left hover:bg-[#1e293b] hover:text-white transition-colors group"
                  >
                    <div className="flex items-center gap-3">
                      <Icon className="w-4 h-4 text-orange-400 group-hover:scale-110 transition-transform" />
                      <span className="font-bold text-slate-200 group-hover:text-white">{item.labelBn}</span>
                    </div>
                    {item.badge && (
                      <span
                        className="text-[9px] font-black px-2 py-0.5 rounded-full text-white shadow-xs"
                        style={{ background: colorScheme.gradient }}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Category Accordion Blocks with iPhone 17 Pro Orange Active Headers */}
            <div className="py-0">
              {categorySections.map((sec) => {
                const isOpen = openSection === sec.id;
                return (
                  <div key={sec.id} className="border-b border-slate-800 last:border-b-0">
                    {/* Section Header Strip with iPhone 17 Pro Orange Theme */}
                    <button
                      type="button"
                      onClick={() => toggleSection(sec.id)}
                      className={`w-full px-4 py-3 flex items-center justify-between text-left font-black transition-all ${
                        isOpen || sec.highlight
                          ? "text-white shadow-inner"
                          : "bg-[#131d31] text-slate-300 hover:bg-[#1a2742]"
                      }`}
                      style={
                        isOpen || sec.highlight
                          ? { background: colorScheme.gradient }
                          : {}
                      }
                    >
                      <div className="flex items-center gap-2.5">
                        <Tag className="w-4 h-4 fill-current shrink-0" />
                        <span className="text-sm tracking-tight">{sec.title}</span>
                      </div>
                      <ChevronDown
                        className={`w-4 h-4 transition-transform duration-200 shrink-0 ${
                          isOpen ? "transform rotate-180 text-white" : "text-slate-400"
                        }`}
                      />
                    </button>

                    {/* Sub-items List with Orange Highlight on hover */}
                    {isOpen && (
                      <div className="bg-[#0b1120] divide-y divide-slate-800/80 py-1">
                        {sec.items.map((sub) => (
                          <button
                            key={sub.id}
                            type="button"
                            onClick={() => handleCategoryClick(sub.id, "all")}
                            className="w-full px-5 py-2.5 flex items-center gap-2.5 text-left text-xs font-semibold text-slate-300 hover:bg-[#1e293b] hover:text-orange-400 transition-colors group"
                          >
                            <span className="text-orange-400 group-hover:scale-125 transition-transform text-xs">🏷️</span>
                            <span className="line-clamp-1">{sub.name}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Policy & Info Links (Contact, Vision, Mission, Privacy policy, Delivery Policy, Terms and condition, Helpline) */}
            <div className="py-2.5 bg-[#0a0f1d] space-y-0.5">
              <div className="px-4 py-1 text-[10px] font-black uppercase tracking-wider text-slate-500">
                Company & Policy Information
              </div>
              {infoPolicies.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setInfoModal({ title: p.title, content: p.content })}
                  className="w-full px-4 py-2 flex items-center gap-2.5 text-left text-xs font-semibold text-slate-400 hover:text-white hover:bg-[#1e293b] transition-colors group"
                >
                  <FileText className="w-3.5 h-3.5 text-orange-400 group-hover:text-orange-300" />
                  <span>{p.label}</span>
                </button>
              ))}
            </div>

            {/* Bottom Contact Pill & Helpline */}
            <div className="p-4 bg-[#0d1527] space-y-2 border-t border-slate-800">
              <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                Direct Helpline & Support
              </div>
              <div className="flex items-center justify-between gap-2">
                <a
                  href="tel:+8801611712060"
                  className="flex-1 py-2.5 px-3 rounded-xl text-white text-xs font-black flex items-center justify-center gap-1.5 shadow-md transition transform active:scale-95"
                  style={{ background: colorScheme.gradient }}
                >
                  <PhoneCall className="w-3.5 h-3.5" />
                  <span>01611-712060</span>
                </a>
                <a
                  href="https://wa.me/8801611712060"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="py-2.5 px-3 rounded-xl bg-[#25D366] hover:bg-emerald-600 text-white text-xs font-bold flex items-center justify-center gap-1 shadow-md transition"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>WhatsApp</span>
                </a>
              </div>
            </div>

            {/* Bottom Close Button (matching Dowas Deal bottom 'x' in Sunset Orange) */}
            <div className="p-4 bg-[#0a0f1d] flex justify-center">
              <button
                type="button"
                onClick={onClose}
                className="w-9 h-9 rounded-xl text-white flex items-center justify-center shadow-lg transition active:scale-95 hover:opacity-90"
                style={{ background: colorScheme.gradient }}
                title="Close Menu"
              >
                <X className="w-5 h-5 stroke-[2.5]" />
              </button>
            </div>

          </div>

          {/* Footer Copyright Strip */}
          <div className="p-2.5 bg-[#060a14] text-center text-[10px] text-slate-500 font-medium border-t border-slate-800">
            © 2026 Elegant Ingenue • iPhone 17 Pro Theme
          </div>
        </div>
      </div>

      {/* Info / Policy Modal */}
      {infoModal && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
          <div className="bg-[#1e293b] text-slate-100 w-full max-w-md rounded-3xl shadow-2xl border border-slate-700 overflow-hidden">
            <div
              className="p-4 text-white flex items-center justify-between"
              style={{ background: colorScheme.gradient }}
            >
              <div className="font-extrabold text-sm flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4" />
                <span>{infoModal.title}</span>
              </div>
              <button
                onClick={() => setInfoModal(null)}
                className="p-1 rounded-full bg-white/20 hover:bg-white/30 text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 text-xs text-slate-300 whitespace-pre-line leading-relaxed font-medium max-h-80 overflow-y-auto">
              {infoModal.content}
            </div>
            <div className="p-3 bg-[#0f172a] border-t border-slate-800 text-right">
              <button
                onClick={() => setInfoModal(null)}
                className="px-5 py-2 rounded-xl text-white text-xs font-black shadow-md transition"
                style={{ background: colorScheme.gradient }}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
