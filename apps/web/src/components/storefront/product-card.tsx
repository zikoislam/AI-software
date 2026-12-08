"use client";

import React from "react";
import Link from "next/link";
import { useBrandColor } from "@/lib/brand-color-context";
import { useLanguage } from "@/lib/language-context";
import { Star, ShoppingBag, Eye, Zap } from "lucide-react";
import { OrderItemData } from "./one-click-order-modal";

export interface ProductItem {
  id: string;
  slug?: string;
  title: string;
  titleEn?: string;
  category: string;
  categoryEn?: string;
  price: number;
  regularPrice: number;
  image: string;
  rating?: number;
  reviewCount?: number;
  inStock?: boolean;
  isHot?: boolean;
  colors?: string[];
  colorsEn?: string[];
  sizes?: string[];
  sizesEn?: string[];
}

interface ProductCardProps {
  product: ProductItem;
  onInstantOrder: (item: OrderItemData) => void;
}

export function ProductCard({ product, onInstantOrder }: ProductCardProps) {
  const { colorScheme } = useBrandColor();
  const { language } = useLanguage();
  const isEn = language === "en";

  const displayTitle = isEn && product.titleEn ? product.titleEn : product.title;
  const displayCategory = isEn && product.categoryEn ? product.categoryEn : product.category;

  const discountAmount = Math.max(0, product.regularPrice - product.price);
  const discountPercent = Math.round((discountAmount / product.regularPrice) * 100);

  return (
    <div className="group bg-[#1e293b] rounded-3xl border border-slate-700/80 shadow-md hover:shadow-2xl hover:border-slate-600 transition-all duration-300 flex flex-col overflow-hidden text-slate-100">
      {/* Product Image Section */}
      <div className="relative aspect-square overflow-hidden bg-slate-800">
        <img
          src={product.image}
          alt={displayTitle}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
        />

        {/* Badges */}
        <div className="absolute top-3 left-3 flex flex-col gap-1.5 z-10">
          {discountPercent > 0 && (
            <span
              className="text-white text-[10px] font-black px-2.5 py-1 rounded-full shadow-md flex items-center gap-0.5"
              style={{ background: colorScheme.gradient }}
            >
              <Zap className="w-2.5 h-2.5 fill-current" />
              <span>{isEn ? `${discountPercent}% OFF` : `${discountPercent}% ছাড়`}</span>
            </span>
          )}
          {product.isHot && (
            <span className="bg-rose-600 text-white text-[10px] font-black px-2 py-0.5 rounded-full shadow-sm">
              {isEn ? "HOT DEAL" : "হট ডিল"}
            </span>
          )}
        </div>

        {/* Savings Tag */}
        {discountAmount > 0 && (
          <div className="absolute bottom-3 left-3 bg-black/70 backdrop-blur-md text-amber-300 text-[10px] font-bold px-2 py-0.5 rounded-md">
            {isEn ? `Save ৳${discountAmount}` : `৳${discountAmount} সাশ্রয়`}
          </div>
        )}
      </div>

      {/* Product Details Section */}
      <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
        <div>
          {/* Category & Rating */}
          <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1">
            <span className="uppercase tracking-wider font-semibold">{displayCategory}</span>
            <div className="flex items-center gap-1 text-amber-500 font-bold">
              <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
              <span>{product.rating || "4.9"}</span>
              <span className="text-slate-400 text-[10px]">({product.reviewCount || 48})</span>
            </div>
          </div>

          {/* Product Title */}
          <Link
            href={`/products/${product.id}`}
            className="block text-xs sm:text-sm font-bold text-white line-clamp-2 hover:underline group-hover:text-orange-400 transition"
          >
            {displayTitle}
          </Link>
        </div>

        {/* Pricing & CTA */}
        <div>
          <div className="flex items-baseline gap-2 mb-3">
            <span className="text-base sm:text-lg font-black" style={{ color: colorScheme.primary }}>
              ৳{product.price.toLocaleString()}
            </span>
            {product.regularPrice > product.price && (
              <span className="text-xs text-slate-400 line-through">
                ৳{product.regularPrice.toLocaleString()}
              </span>
            )}
          </div>

          {/* Action Buttons matching conversion layout */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() =>
                onInstantOrder({
                  id: product.id,
                  title: displayTitle,
                  price: product.price,
                  regularPrice: product.regularPrice,
                  image: product.image,
                  selectedColor: isEn && product.colorsEn ? product.colorsEn[0] : product.colors?.[0],
                  selectedSize: isEn && product.sizesEn ? product.sizesEn[0] : product.sizes?.[0],
                })
              }
              className="py-2.5 px-2 rounded-xl text-white text-xs font-black shadow-md flex items-center justify-center gap-1 transition transform active:scale-95"
              style={{ background: colorScheme.gradient }}
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>{isEn ? "Add to Cart" : "কার্টে যোগ করুন"}</span>
            </button>

            <Link
              href={`/products/${product.id}`}
              className="py-2.5 px-2 rounded-xl border border-slate-700 hover:bg-slate-700/60 text-slate-200 text-xs font-bold flex items-center justify-center gap-1 transition"
            >
              <Eye className="w-3.5 h-3.5 text-slate-400" />
              <span>{isEn ? "View Details" : "বিস্তারিত"}</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
