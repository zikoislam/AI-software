"use client";

import React, { createContext, useContext, useEffect, useState } from "react";

export type BrandColor = "orange" | "amber" | "blue" | "emerald" | "purple" | "rose";

export interface ColorScheme {
  id: BrandColor;
  name: string;
  bnName: string;
  primary: string;
  hover: string;
  light: string;
  ring: string;
  gradient: string;
  hex: string;
}

export const BRAND_COLORS: Record<BrandColor, ColorScheme> = {
  orange: {
    id: "orange",
    name: "iPhone 17 Pro Orange",
    bnName: "আইফোন ১৭ প্রো অরেঞ্জ",
    primary: "#ea580c",
    hover: "#c2410c",
    light: "#fff7ed",
    ring: "rgba(234, 88, 12, 0.35)",
    gradient: "linear-gradient(135deg, #fb923c 0%, #ea580c 50%, #c2410c 100%)",
    hex: "#ea580c",
  },
  amber: {
    id: "amber",
    name: "Titanium Copper",
    bnName: "টাইটানিয়াম কপার",
    primary: "#d97706",
    hover: "#b45309",
    light: "#fef3c7",
    ring: "rgba(217, 119, 6, 0.35)",
    gradient: "linear-gradient(135deg, #f59e0b 0%, #d97706 50%, #b45309 100%)",
    hex: "#d97706",
  },
  blue: {
    id: "blue",
    name: "Sapphire Royal",
    bnName: "স্যাফায়ার রয়্যাল ব্লু",
    primary: "#2563eb",
    hover: "#1d4ed8",
    light: "#eff6ff",
    ring: "rgba(37, 99, 235, 0.35)",
    gradient: "linear-gradient(135deg, #3b82f6 0%, #2563eb 50%, #1d4ed8 100%)",
    hex: "#2563eb",
  },
  emerald: {
    id: "emerald",
    name: "Emerald Green",
    bnName: "পান্না সবুজ",
    primary: "#059669",
    hover: "#047857",
    light: "#ecfdf5",
    ring: "rgba(5, 150, 105, 0.35)",
    gradient: "linear-gradient(135deg, #10b981 0%, #059669 50%, #047857 100%)",
    hex: "#059669",
  },
  purple: {
    id: "purple",
    name: "Cosmic Purple",
    bnName: "কসমিক পার্পল",
    primary: "#7c3aed",
    hover: "#6d28d9",
    light: "#f5f3ff",
    ring: "rgba(124, 58, 237, 0.35)",
    gradient: "linear-gradient(135deg, #8b5cf6 0%, #7c3aed 50%, #6d28d9 100%)",
    hex: "#7c3aed",
  },
  rose: {
    id: "rose",
    name: "Crimson Red",
    bnName: "ক্রিমসন লাল",
    primary: "#e11d48",
    hover: "#be123c",
    light: "#fff1f2",
    ring: "rgba(225, 29, 72, 0.35)",
    gradient: "linear-gradient(135deg, #f43f5e 0%, #e11d48 50%, #be123c 100%)",
    hex: "#e11d48",
  },
};

interface BrandColorContextType {
  brandColor: BrandColor;
  colorScheme: ColorScheme;
  setBrandColor: (color: BrandColor) => void;
  availableColors: ColorScheme[];
}

const BrandColorContext = createContext<BrandColorContextType>({
  brandColor: "orange",
  colorScheme: BRAND_COLORS.orange,
  setBrandColor: () => {},
  availableColors: Object.values(BRAND_COLORS),
});

export function BrandColorProvider({ children }: { children: React.ReactNode }) {
  const [brandColor, setBrandColorState] = useState<BrandColor>("orange");

  const applyColorsToDOM = (scheme: ColorScheme) => {
    if (typeof document === "undefined") return;
    const root = document.documentElement;
    root.style.setProperty("--brand-primary", scheme.primary);
    root.style.setProperty("--brand-hover", scheme.hover);
    root.style.setProperty("--brand-light", scheme.light);
    root.style.setProperty("--brand-ring", scheme.ring);
    root.style.setProperty("--brand-gradient", scheme.gradient);
  };

  useEffect(() => {
    try {
      const stored = localStorage.getItem("fcommerce_brand_accent") as BrandColor | null;
      if (stored && BRAND_COLORS[stored]) {
        setBrandColorState(stored);
        applyColorsToDOM(BRAND_COLORS[stored]);
        return;
      }
    } catch {
      // Local storage not available
    }
    // Default to iPhone 17 Pro Orange
    applyColorsToDOM(BRAND_COLORS.orange);
  }, []);

  const setBrandColor = (color: BrandColor) => {
    if (!BRAND_COLORS[color]) return;
    setBrandColorState(color);
    applyColorsToDOM(BRAND_COLORS[color]);
    try {
      localStorage.setItem("fcommerce_brand_accent", color);
    } catch {
      // ignore
    }
  };

  return (
    <BrandColorContext.Provider
      value={{
        brandColor,
        colorScheme: BRAND_COLORS[brandColor],
        setBrandColor,
        availableColors: Object.values(BRAND_COLORS),
      }}
    >
      {children}
    </BrandColorContext.Provider>
  );
}

export function useBrandColor() {
  return useContext(BrandColorContext);
}
