"use client";

import React, { useState } from "react";
import { useBrandColor, BrandColor } from "@/lib/brand-color-context";
import { Palette, Check } from "lucide-react";

export function ColorSwitcherPill() {
  const { brandColor, setBrandColor, availableColors, colorScheme } = useBrandColor();
  const [open, setOpen] = useState(false);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border transition shadow-sm bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 hover:border-slate-300 text-slate-700 dark:text-slate-200"
        title="থিম কালার পরিবর্তন করুন (Change Theme Color)"
      >
        <div
          className="w-3.5 h-3.5 rounded-full shadow-inner ring-1 ring-white/50"
          style={{ backgroundColor: colorScheme.primary }}
        />
        <Palette className="w-3.5 h-3.5 text-slate-500" />
        <span className="hidden sm:inline text-[11px]">{colorScheme.name.split(" ")[0]}</span>
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-64 bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-3.5 z-50 animate-in fade-in zoom-in-95 duration-150">
          <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100 dark:border-slate-800">
            <div>
              <div className="text-xs font-bold text-slate-800 dark:text-slate-100">স্টোর কালার থিম</div>
              <div className="text-[10px] text-slate-400">পছন্দমতো ব্র্যান্ড কালার বাছাই করুন</div>
            </div>
            <button
              onClick={() => setOpen(false)}
              className="text-xs font-bold text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              ✕
            </button>
          </div>

          <div className="space-y-1.5">
            {availableColors.map((c) => {
              const isSelected = brandColor === c.id;
              return (
                <button
                  key={c.id}
                  onClick={() => {
                    setBrandColor(c.id as BrandColor);
                    setOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition ${
                    isSelected
                      ? "bg-slate-100 dark:bg-slate-800 font-bold text-slate-900 dark:text-white"
                      : "hover:bg-slate-50 dark:hover:bg-slate-800/60 text-slate-600 dark:text-slate-300"
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className="w-4 h-4 rounded-full shadow-sm shrink-0 ring-2 ring-white dark:ring-slate-900"
                      style={{ backgroundColor: c.primary }}
                    />
                    <div className="text-left">
                      <div className="leading-tight">{c.name}</div>
                      <div className="text-[9px] text-slate-400 dark:text-slate-500">{c.bnName}</div>
                    </div>
                  </div>
                  {isSelected && <Check className="w-4 h-4 text-emerald-500" />}
                </button>
              );
            })}
          </div>

          <div className="mt-3 pt-2 border-t border-slate-100 dark:border-slate-800 text-[10px] text-center text-slate-400">
            ডিফল্ট: iPhone 17 Pro Sunset Orange
          </div>
        </div>
      )}
    </div>
  );
}
