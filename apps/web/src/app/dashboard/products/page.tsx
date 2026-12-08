"use client";

import React, { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { Pagination } from "@/components/pagination";
import {
  PackageCheck,
  Plus,
  Search,
  Filter,
  Barcode,
  Printer,
  Trash2,
  Edit,
  Tag,
  DollarSign,
  TrendingUp,
  Boxes,
  Layers,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  X,
  Check,
  Eye,
  RefreshCw,
  Archive,
  Radio,
  ExternalLink,
  Globe,
  Copy,
} from "lucide-react";

interface VariantItem {
  id?: string;
  sku: string;
  title?: string;
  size?: string;
  color?: string;
  price: number;
  costPrice?: number;
  compareAtPrice?: number;
  stockQuantity: number;
  weightKg?: number;
  barcode?: string;
}

export default function ProductsManagerPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [selectedStatus, setSelectedStatus] = useState<"ALL" | "ACTIVE" | "DRAFT" | "ARCHIVED">("ALL");
  const debouncedSearch = useDebouncedValue(searchInput, 300);

  // Notifications
  const [notification, setNotification] = useState<{ type: "success" | "error"; message: string } | null>(null);

  // Modals
  const [isMatrixModalOpen, setIsMatrixModalOpen] = useState(false);
  const [isFeedModalOpen, setIsFeedModalOpen] = useState(false);
  const [copiedFeedUrl, setCopiedFeedUrl] = useState<string | null>(null);
  const [feedWebsiteUrl, setFeedWebsiteUrl] = useState("");
  const [feedDefaultBrand, setFeedDefaultBrand] = useState("");
  const [selectedProductForBarcode, setSelectedProductForBarcode] = useState<any | null>(null);
  const [selectedVariantForBarcode, setSelectedVariantForBarcode] = useState<any | null>(null);

  // Fetch Feed Settings
  const { data: feedData, refetch: refetchFeeds } = useQuery({
    queryKey: ["catalog-feeds"],
    queryFn: async () => {
      const res = await api.get("/feeds/settings");
      const d = res.data?.data;
      if (d) {
        setFeedWebsiteUrl(d.storeWebsiteUrl || "");
        setFeedDefaultBrand(d.defaultBrand || "");
      }
      return d;
    },
  });

  const saveFeedMutation = useMutation({
    mutationFn: async (payload: any) => {
      const res = await api.put("/feeds/settings", payload);
      return res.data?.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["catalog-feeds"] });
      setNotification({ type: "success", message: "Catalog feed settings updated successfully." });
    },
    onError: (err: any) => {
      setNotification({ type: "error", message: err.response?.data?.message || "Failed to save feed settings." });
    },
  });

  // Form State for Product & Matrix Builder
  const [formTitle, setFormTitle] = useState("");
  const [formDescription, setFormDescription] = useState("");
  const [formCategory, setFormCategory] = useState("Clothing");
  const [formBrand, setFormBrand] = useState("");
  const [formTags, setFormTags] = useState("");
  const [formImageUrl, setFormImageUrl] = useState("");
  const [formSellingPrice, setFormSellingPrice] = useState<number>(1200);
  const [formComparePrice, setFormComparePrice] = useState<number>(1500);
  const [formCostPrice, setFormCostPrice] = useState<number>(700);

  // Matrix Generator Options
  const [selectedSizes, setSelectedSizes] = useState<string[]>(["M", "L", "XL"]);
  const [selectedColors, setSelectedColors] = useState<string[]>(["Black", "White"]);
  const [customSizeInput, setCustomSizeInput] = useState("");
  const [customColorInput, setCustomColorInput] = useState("");
  const [matrixVariants, setMatrixVariants] = useState<VariantItem[]>([]);

  // Fetch Products
  const { data, isLoading, refetch, isFetching } = useQuery({
    queryKey: ["products-list", page, debouncedSearch, selectedCategory, selectedStatus],
    queryFn: async () => {
      const params: any = { page, limit: 15 };
      if (debouncedSearch.trim()) params.search = debouncedSearch.trim();
      if (selectedCategory !== "ALL") params.category = selectedCategory;
      if (selectedStatus !== "ALL") params.status = selectedStatus;
      const res = await api.get("/products", { params });
      return {
        items: res.data?.data || [],
        pagination: res.data?.pagination || { page: 1, limit: 15, total: 0, totalPages: 0 },
      };
    },
  });

  const products = data?.items || [];
  const pagination = data?.pagination || { page: 1, limit: 15, total: 0, totalPages: 0 };

  // Calculate Summary KPI Stats
  const summaryStats = useMemo(() => {
    let totalStock = 0;
    let inventoryValue = 0;
    let totalVariantsCount = 0;
    let marginSum = 0;
    let countedProducts = 0;

    for (const p of products) {
      totalStock += p.TotalStock || 0;
      const vars = p.Variants || [];
      totalVariantsCount += vars.length;
      for (const v of vars) {
        inventoryValue += (Number(v.Price) || 0) * (Number(v.StockQuantity) || 0);
      }
      if (p.ProfitMargin !== undefined) {
        marginSum += p.ProfitMargin;
        countedProducts++;
      }
    }

    return {
      totalProducts: pagination.total || products.length,
      totalVariants: totalVariantsCount,
      totalStock,
      inventoryValue,
      avgMargin: countedProducts > 0 ? Math.round(marginSum / countedProducts) : 40,
    };
  }, [products, pagination]);

  // Generate Matrix Helper
  const handleGenerateMatrix = () => {
    const sizes = selectedSizes.length > 0 ? selectedSizes : ["Standard"];
    const colors = selectedColors.length > 0 ? selectedColors : ["Default"];

    const slug = (formTitle || "PROD")
      .substring(0, 8)
      .replace(/[^a-zA-Z0-9]/g, "")
      .toUpperCase();

    const generated: VariantItem[] = [];

    for (const size of sizes) {
      for (const color of colors) {
        const sizeSlug = size.replace(/\s+/g, "").toUpperCase();
        const colorSlug = color.replace(/\s+/g, "").toUpperCase();
        const randId = Math.floor(100 + Math.random() * 900);
        const sku = `${slug}-${sizeSlug}-${colorSlug}-${randId}`;
        const barcode = `880${Date.now().toString().slice(-7)}${Math.floor(10 + Math.random() * 90)}`;

        generated.push({
          sku,
          title: `${formTitle} - ${size} (${color})`.trim(),
          size,
          color,
          price: formSellingPrice,
          costPrice: formCostPrice,
          compareAtPrice: formComparePrice,
          stockQuantity: 10,
          weightKg: 0.5,
          barcode,
        });
      }
    }

    setMatrixVariants(generated);
  };

  // Create Product Mutation
  const createProductMutation = useMutation({
    mutationFn: async (payload: any) => {
      const res = await api.post("/products/matrix", payload);
      return res.data?.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["products-list"] });
      setNotification({ type: "success", message: "প্রোডাক্ট এবং ভ্যারিয়েন্ট ম্যাট্রিক্স সফলভাবে তৈরি হয়েছে!" });
      setIsMatrixModalOpen(false);
      resetForm();
    },
    onError: (err: any) => {
      setNotification({
        type: "error",
        message: err.response?.data?.error?.message || "প্রোডাক্ট তৈরি করতে সমস্যা হয়েছে।",
      });
    },
  });

  // Archive / Delete Mutation
  const deleteProductMutation = useMutation({
    mutationFn: async (productId: string) => {
      const res = await api.delete(`/products/${productId}`);
      return res.data?.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["products-list"] });
      setNotification({ type: "success", message: "প্রোডাক্ট সফলভাবে আর্কাইভ করা হয়েছে।" });
    },
    onError: (err: any) => {
      setNotification({
        type: "error",
        message: err.response?.data?.error?.message || "প্রোডাক্ট ডিলিট করতে সমস্যা হয়েছে।",
      });
    },
  });

  const resetForm = () => {
    setFormTitle("");
    setFormDescription("");
    setFormCategory("Clothing");
    setFormBrand("");
    setFormTags("");
    setFormImageUrl("");
    setFormSellingPrice(1200);
    setFormComparePrice(1500);
    setFormCostPrice(700);
    setMatrixVariants([]);
  };

  // Available Presets
  const standardSizes = ["S", "M", "L", "XL", "XXL", "3XL", "Free Size"];
  const standardColors = ["Black", "White", "Navy", "Maroon", "Olive", "Royal Blue", "Beige", "Grey"];

  const calculatedProfit = formSellingPrice - formCostPrice;
  const calculatedMargin = formSellingPrice > 0 ? Math.round((calculatedProfit / formSellingPrice) * 100) : 0;

  return (
    <div className="space-y-6 max-w-[1600px] mx-auto p-4 sm:p-6">
      {/* Toast Notification */}
      {notification && (
        <div
          className={`p-4 rounded-2xl flex items-center justify-between shadow-lg transition-all ${
            notification.type === "success"
              ? "bg-emerald-50 text-emerald-900 border border-emerald-200"
              : "bg-rose-50 text-rose-900 border border-rose-200"
          }`}
        >
          <div className="flex items-center gap-3">
            {notification.type === "success" ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
            )}
            <p className="text-xs font-semibold">{notification.message}</p>
          </div>
          <button
            onClick={() => setNotification(null)}
            className="text-xs font-bold text-slate-500 hover:text-slate-800"
          >
            ✕
          </button>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-500 font-medium mb-1">
            <span>Catalog</span>
            <span>/</span>
            <span className="text-blue-600 font-semibold">Product Manager</span>
          </div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2.5">
            <PackageCheck className="w-7 h-7 text-blue-600" />
            <span>Product Manager &amp; Matrix Studio</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Multi-variant SKU generation, COGS &amp; profit margin calculation, and Code-128 barcode thermal printing.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => refetch()}
            disabled={isFetching}
            className="p-2.5 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-700 transition"
            title="Refresh Products"
          >
            <RefreshCw className={`w-4 h-4 ${isFetching ? "animate-spin text-blue-600" : ""}`} />
          </button>
          <button
            onClick={() => setIsFeedModalOpen(true)}
            className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-semibold transition"
          >
            <Radio className="w-4 h-4 text-emerald-600 animate-pulse" />
            <span>Meta &amp; Google Feeds</span>
          </button>
          <button
            onClick={() => {
              resetForm();
              setIsMatrixModalOpen(true);
            }}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-md shadow-blue-600/20 transition active:scale-95"
          >
            <Plus className="w-4 h-4" />
            <span>Add Product &amp; Variant Matrix</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-sm flex items-center justify-between">
          <div>
            <div className="text-[11px] font-medium text-slate-500">Total Products</div>
            <div className="text-2xl font-black text-slate-900 mt-0.5">{summaryStats.totalProducts}</div>
            <div className="text-[10px] text-emerald-600 font-semibold mt-1">Live in Catalog</div>
          </div>
          <div className="h-11 w-11 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
            <Boxes className="w-5 h-5" />
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-sm flex items-center justify-between">
          <div>
            <div className="text-[11px] font-medium text-slate-500">Active SKUs (Variants)</div>
            <div className="text-2xl font-black text-slate-900 mt-0.5">{summaryStats.totalVariants}</div>
            <div className="text-[10px] text-indigo-600 font-semibold mt-1">Multi-size &amp; colors</div>
          </div>
          <div className="h-11 w-11 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold">
            <Layers className="w-5 h-5" />
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-sm flex items-center justify-between">
          <div>
            <div className="text-[11px] font-medium text-slate-500">Total Stock (Units)</div>
            <div className="text-2xl font-black text-slate-900 mt-0.5">{summaryStats.totalStock}</div>
            <div className="text-[10px] text-slate-400 font-semibold mt-1">Warehouse inventory</div>
          </div>
          <div className="h-11 w-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
            <Boxes className="w-5 h-5" />
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-sm flex items-center justify-between">
          <div>
            <div className="text-[11px] font-medium text-slate-500">Average Profit Margin</div>
            <div className="text-2xl font-black text-emerald-600 mt-0.5">{summaryStats.avgMargin}%</div>
            <div className="text-[10px] text-slate-400 font-semibold mt-1">Across all SKUs (COGS)</div>
          </div>
          <div className="h-11 w-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
            <TrendingUp className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white p-3.5 rounded-2xl border border-slate-200/80 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2 flex-1 max-w-md">
          <div className="relative w-full">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-2.5" />
            <input
              type="search"
              placeholder="Search by Title, SKU, or Brand..."
              value={searchInput}
              onChange={(e) => {
                setSearchInput(e.target.value);
                setPage(1);
              }}
              className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50/80 border border-slate-200/80 rounded-full focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:bg-white transition"
            />
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 text-xs text-slate-600 font-semibold">
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            <span>Status:</span>
            <select
              value={selectedStatus}
              onChange={(e) => {
                setSelectedStatus(e.target.value as any);
                setPage(1);
              }}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold focus:outline-none"
            >
              <option value="ALL">All Status</option>
              <option value="ACTIVE">Active</option>
              <option value="DRAFT">Draft</option>
              <option value="ARCHIVED">Archived</option>
            </select>
          </div>
        </div>
      </div>

      {/* Products Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider text-[10px]">
                <th className="py-3.5 px-4">Product &amp; Category</th>
                <th className="py-3.5 px-4">Variants &amp; SKUs</th>
                <th className="py-3.5 px-4">Cost (COGS)</th>
                <th className="py-3.5 px-4">Selling Price</th>
                <th className="py-3.5 px-4">Profit Margin</th>
                <th className="py-3.5 px-4">Total Stock</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    <div className="w-5 h-5 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                    <span>Loading products catalog...</span>
                  </td>
                </tr>
              ) : products.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    <PackageCheck className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                    <p className="font-bold text-slate-600">No products found</p>
                    <p className="text-[11px] mt-0.5">Click "Add Product &amp; Variant Matrix" to create your first SKU.</p>
                  </td>
                </tr>
              ) : (
                products.map((product: any) => {
                  const variants = product.Variants || [];
                  const firstImage = Array.isArray(product.Images) && product.Images.length > 0 ? product.Images[0] : null;

                  return (
                    <tr key={product.Id} className="hover:bg-slate-50/60 transition-colors">
                      {/* Product & Category */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-11 h-11 rounded-xl bg-slate-100 border border-slate-200 overflow-hidden shrink-0 flex items-center justify-center">
                            {firstImage ? (
                              <img src={firstImage} alt={product.Title} className="w-full h-full object-cover" />
                            ) : (
                              <Boxes className="w-5 h-5 text-slate-400" />
                            )}
                          </div>
                          <div>
                            <div className="font-bold text-slate-900 leading-snug">{product.Title}</div>
                            <div className="flex items-center gap-2 mt-0.5 text-[10px] text-slate-400">
                              <span className="font-medium text-slate-600">{product.Category || "General"}</span>
                              {product.Brand && (
                                <>
                                  <span>•</span>
                                  <span className="text-blue-600 font-semibold">{product.Brand}</span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Variants & SKUs */}
                      <td className="py-3.5 px-4">
                        <div className="flex flex-wrap gap-1 max-w-xs">
                          {variants.length > 0 ? (
                            variants.slice(0, 3).map((v: any) => (
                              <span
                                key={v.Id}
                                className="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-slate-700 text-[10px] font-mono"
                              >
                                {v.Size || "STD"} {v.Color ? `· ${v.Color}` : ""}
                              </span>
                            ))
                          ) : (
                            <span className="text-slate-400 text-[11px]">No variants</span>
                          )}
                          {variants.length > 3 && (
                            <span className="px-1.5 py-0.5 rounded-md bg-blue-50 text-blue-700 font-bold text-[10px]">
                              +{variants.length - 3} more
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Cost Price */}
                      <td className="py-3.5 px-4 font-mono text-slate-500">
                        ৳{Number(product.CostPrice || 0).toLocaleString()}
                      </td>

                      {/* Selling Price */}
                      <td className="py-3.5 px-4 font-mono font-bold text-slate-900">
                        {product.MinPrice === product.MaxPrice
                          ? `৳${Number(product.MinPrice || 0).toLocaleString()}`
                          : `৳${Number(product.MinPrice || 0).toLocaleString()} - ৳${Number(product.MaxPrice || 0).toLocaleString()}`}
                      </td>

                      {/* Profit Margin */}
                      <td className="py-3.5 px-4">
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <TrendingUp className="w-3 h-3" />
                          <span>{product.ProfitMargin || 0}% Margin</span>
                        </span>
                      </td>

                      {/* Stock Quantity */}
                      <td className="py-3.5 px-4">
                        <div className="font-black text-slate-900 font-mono text-xs">
                          {product.TotalStock || 0}
                        </div>
                        <div className="text-[10px] text-slate-400">units across SKUs</div>
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-4">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            product.Status === "ACTIVE"
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : product.Status === "DRAFT"
                              ? "bg-amber-50 text-amber-700 border border-amber-200"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {product.Status || "ACTIVE"}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-right space-x-1.5 shrink-0">
                        {/* Thermal Barcode Print */}
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedProductForBarcode(product);
                            setSelectedVariantForBarcode(variants[0] || null);
                          }}
                          className="p-1.5 text-slate-600 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition"
                          title="Print Code-128 Thermal Barcode"
                        >
                          <Barcode className="w-4 h-4" />
                        </button>

                        {/* Archive / Delete */}
                        <button
                          type="button"
                          onClick={() => {
                            if (confirm(`Are you sure you want to archive "${product.Title}"?`)) {
                              deleteProductMutation.mutate(product.Id);
                            }
                          }}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                          title="Archive Product"
                        >
                          <Archive className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="px-5 py-3 border-t border-slate-100 bg-slate-50/50">
          <Pagination pagination={pagination} onPageChange={(p) => setPage(p)} />
        </div>
      </div>

      {/* ========================================================================= */}
      {/* ADD PRODUCT & MATRIX GENERATOR MODAL                                     */}
      {/* ========================================================================= */}
      {isMatrixModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-4xl w-full p-6 shadow-2xl border border-slate-100 space-y-5 max-h-[92vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-blue-600" />
                  <span>Product Matrix &amp; Multi-Variant Studio</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Define product attributes, pricing with COGS, and automatically generate SKU combinations with barcodes.
                </p>
              </div>
              <button
                onClick={() => setIsMatrixModalOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (matrixVariants.length === 0) {
                  setNotification({ type: "error", message: "অনুগ্রহ করে '⚡ Generate Matrix' বাটনে ক্লিক করে ভ্যারিয়েন্ট তৈরি করুন।" });
                  return;
                }
                createProductMutation.mutate({
                  title: formTitle,
                  description: formDescription,
                  category: formCategory,
                  brand: formBrand,
                  tags: formTags ? formTags.split(",").map((t) => t.trim()) : [],
                  images: formImageUrl ? [formImageUrl] : [],
                  costPrice: Number(formCostPrice) || 0,
                  compareAtPrice: Number(formComparePrice) || 0,
                  basePrice: Number(formSellingPrice) || 0,
                  variants: matrixVariants,
                });
              }}
              className="space-y-5 text-xs"
            >
              {/* Basic Info */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2 space-y-1">
                  <label className="font-bold text-slate-700">Product Title *</label>
                  <input
                    type="text"
                    required
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    placeholder="e.g. Premium Cotton Festive Panjabi"
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Category</label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  >
                    <option value="Clothing">Clothing</option>
                    <option value="Panjabi">Panjabi</option>
                    <option value="Sharee">Sharee</option>
                    <option value="Footwear">Footwear</option>
                    <option value="Accessories">Accessories</option>
                    <option value="Cosmetics">Cosmetics</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Brand Name</label>
                  <input
                    type="text"
                    value={formBrand}
                    onChange={(e) => setFormBrand(e.target.value)}
                    placeholder="e.g. Royal Heritage"
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Image URL</label>
                  <input
                    type="url"
                    value={formImageUrl}
                    onChange={(e) => setFormImageUrl(e.target.value)}
                    placeholder="https://example.com/image.jpg"
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  />
                </div>
              </div>

              {/* Pricing, COGS & Margins Box */}
              <div className="p-4 rounded-2xl bg-gradient-to-r from-blue-50/60 via-indigo-50/40 to-slate-50 border border-blue-200/80 space-y-3">
                <div className="font-bold text-slate-800 flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <DollarSign className="w-4 h-4 text-blue-600" />
                    <span>Pricing &amp; Cost of Goods Sold (COGS)</span>
                  </div>
                  <span className="text-[10px] text-blue-700 font-bold bg-white px-2 py-0.5 rounded-full border border-blue-200">
                    Auto-Margin Calculator
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <label className="font-medium text-slate-600">Cost Price / COGS (কেনা দাম)</label>
                    <input
                      type="number"
                      min={0}
                      value={formCostPrice}
                      onChange={(e) => setFormCostPrice(Number(e.target.value))}
                      placeholder="৳ 700"
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 font-mono"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-bold text-slate-800">Selling Price (বিক্রয়মূল্য) *</label>
                    <input
                      type="number"
                      required
                      min={0}
                      value={formSellingPrice}
                      onChange={(e) => setFormSellingPrice(Number(e.target.value))}
                      placeholder="৳ 1200"
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 font-mono font-bold text-blue-600"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-medium text-slate-600">Compare-at Price (MRP/কাটা মূল্য)</label>
                    <input
                      type="number"
                      min={0}
                      value={formComparePrice}
                      onChange={(e) => setFormComparePrice(Number(e.target.value))}
                      placeholder="৳ 1500"
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 font-mono text-slate-400 line-through"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-4 pt-1 text-[11px] font-semibold text-slate-700">
                  <div>
                    Profit Per Unit: <span className="text-emerald-600 font-bold font-mono">৳{calculatedProfit}</span>
                  </div>
                  <div>•</div>
                  <div>
                    Profit Margin: <span className="text-emerald-600 font-black font-mono">{calculatedMargin}%</span>
                  </div>
                </div>
              </div>

              {/* ⚡ Variant Matrix Generator Section */}
              <div className="p-4 rounded-2xl bg-white border border-slate-200/90 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="font-bold text-slate-800 flex items-center gap-1.5">
                    <Layers className="w-4 h-4 text-indigo-600" />
                    <span>Variant Matrix Generator (সাইজ ও কালার নির্বাচন)</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleGenerateMatrix}
                    className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-sm transition active:scale-95"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>⚡ Generate Matrix ({selectedSizes.length * selectedColors.length} SKUs)</span>
                  </button>
                </div>

                {/* Size Selector */}
                <div className="space-y-1.5">
                  <label className="font-semibold text-slate-600 text-[11px]">Select Sizes:</label>
                  <div className="flex flex-wrap gap-1.5">
                    {standardSizes.map((sz) => {
                      const isSelected = selectedSizes.includes(sz);
                      return (
                        <button
                          key={sz}
                          type="button"
                          onClick={() => {
                            setSelectedSizes(
                              isSelected ? selectedSizes.filter((s) => s !== sz) : [...selectedSizes, sz]
                            );
                          }}
                          className={`px-3 py-1 rounded-lg border text-xs font-semibold transition ${
                            isSelected
                              ? "bg-indigo-50 border-indigo-500 text-indigo-700"
                              : "bg-white border-slate-200 text-slate-600 hover:border-slate-300"
                          }`}
                        >
                          {sz}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Color Selector */}
                <div className="space-y-1.5">
                  <label className="font-semibold text-slate-600 text-[11px]">Select Colors:</label>
                  <div className="flex flex-wrap gap-1.5">
                    {standardColors.map((cl) => {
                      const isSelected = selectedColors.includes(cl);
                      return (
                        <button
                          key={cl}
                          type="button"
                          onClick={() => {
                            setSelectedColors(
                              isSelected ? selectedColors.filter((c) => c !== cl) : [...selectedColors, cl]
                            );
                          }}
                          className={`px-3 py-1 rounded-lg border text-xs font-semibold transition ${
                            isSelected
                              ? "bg-indigo-50 border-indigo-500 text-indigo-700"
                              : "bg-white border-slate-200 text-slate-600 hover:border-slate-300"
                          }`}
                        >
                          {cl}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Generated Matrix SKU Table */}
                {matrixVariants.length > 0 && (
                  <div className="pt-2 border-t border-slate-100 space-y-2">
                    <div className="font-bold text-slate-700 text-xs flex items-center justify-between">
                      <span>Generated SKUs &amp; Barcode Matrix ({matrixVariants.length} Variants)</span>
                    </div>

                    <div className="max-h-56 overflow-y-auto border border-slate-200 rounded-xl">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 sticky top-0 text-[10px] text-slate-500 font-bold uppercase">
                          <tr>
                            <th className="py-2 px-3">SKU</th>
                            <th className="py-2 px-3">Size / Color</th>
                            <th className="py-2 px-3">Price</th>
                            <th className="py-2 px-3">Cost</th>
                            <th className="py-2 px-3">Stock</th>
                            <th className="py-2 px-3">Barcode</th>
                            <th className="py-2 px-3 text-right">Remove</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 font-mono text-[11px]">
                          {matrixVariants.map((mv, idx) => (
                            <tr key={idx} className="hover:bg-slate-50/50">
                              <td className="py-2 px-3 text-slate-800 font-bold">{mv.sku}</td>
                              <td className="py-2 px-3 font-sans text-slate-600">
                                {mv.size} / {mv.color}
                              </td>
                              <td className="py-2 px-3">
                                <input
                                  type="number"
                                  value={mv.price}
                                  onChange={(e) => {
                                    const val = Number(e.target.value);
                                    setMatrixVariants(
                                      matrixVariants.map((m, i) => (i === idx ? { ...m, price: val } : m))
                                    );
                                  }}
                                  className="w-16 px-1.5 py-0.5 border rounded text-xs"
                                />
                              </td>
                              <td className="py-2 px-3">
                                <input
                                  type="number"
                                  value={mv.costPrice}
                                  onChange={(e) => {
                                    const val = Number(e.target.value);
                                    setMatrixVariants(
                                      matrixVariants.map((m, i) => (i === idx ? { ...m, costPrice: val } : m))
                                    );
                                  }}
                                  className="w-16 px-1.5 py-0.5 border rounded text-xs"
                                />
                              </td>
                              <td className="py-2 px-3">
                                <input
                                  type="number"
                                  value={mv.stockQuantity}
                                  onChange={(e) => {
                                    const val = Number(e.target.value);
                                    setMatrixVariants(
                                      matrixVariants.map((m, i) => (i === idx ? { ...m, stockQuantity: val } : m))
                                    );
                                  }}
                                  className="w-14 px-1.5 py-0.5 border rounded text-xs font-bold"
                                />
                              </td>
                              <td className="py-2 px-3 text-slate-500 text-[10px]">{mv.barcode}</td>
                              <td className="py-2 px-3 text-right">
                                <button
                                  type="button"
                                  onClick={() => setMatrixVariants(matrixVariants.filter((_, i) => i !== idx))}
                                  className="text-rose-500 hover:text-rose-700"
                                >
                                  ✕
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>

              {/* Modal Footer */}
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsMatrixModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-100 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createProductMutation.isPending}
                  className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold shadow-md shadow-blue-500/20 transition flex items-center gap-1.5"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>
                    {createProductMutation.isPending
                      ? "Saving Product & Matrix..."
                      : `Save Product & ${matrixVariants.length} SKUs`}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* THERMAL BARCODE STICKER PRINT MODAL                                      */}
      {/* ========================================================================= */}
      {selectedProductForBarcode && selectedVariantForBarcode && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl border border-slate-100 space-y-4 text-center">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <span className="font-bold text-xs text-slate-800 flex items-center gap-1.5">
                <Barcode className="w-4 h-4 text-blue-600" />
                <span>Thermal Barcode Label (Code-128)</span>
              </span>
              <button
                onClick={() => {
                  setSelectedProductForBarcode(null);
                  setSelectedVariantForBarcode(null);
                }}
                className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Visual 4x6 / 2x1 Sticker Preview */}
            <div className="p-4 bg-white border-2 border-dashed border-slate-300 rounded-2xl shadow-inner space-y-2">
              <div className="font-black text-xs uppercase tracking-wider text-slate-900">
                F-Commerce Merchant
              </div>
              <div className="font-bold text-xs text-slate-800 line-clamp-1">
                {selectedProductForBarcode.Title}
              </div>
              <div className="text-[11px] text-slate-600 flex justify-center gap-2 font-mono">
                <span>Size: {selectedVariantForBarcode.Size || "STD"}</span>
                <span>•</span>
                <span>Color: {selectedVariantForBarcode.Color || "DEF"}</span>
              </div>
              <div className="font-black text-sm text-slate-900 font-mono">
                BDT ৳{Number(selectedVariantForBarcode.Price || 0).toLocaleString()}
              </div>

              {/* Code-128 Mockup Visual */}
              <div className="py-2 flex flex-col items-center justify-center">
                <div className="w-48 h-10 flex items-center justify-between px-2 bg-slate-950 text-white font-mono text-[9px]">
                  <span className="tracking-widest">||| | |||| | ||||| | |||</span>
                </div>
                <div className="text-[10px] font-mono tracking-widest text-slate-700 mt-1">
                  *{selectedVariantForBarcode.Barcode || "880123456789"}*
                </div>
              </div>
            </div>

            {/* Print Trigger */}
            <div className="flex gap-2 justify-center pt-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-md shadow-blue-500/20 transition"
              >
                <Printer className="w-4 h-4" />
                <span>Print Thermal Sticker</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* REAL-TIME DYNAMIC CATALOG FEEDS (META & GOOGLE) MODAL                     */}
      {/* ========================================================================= */}
      {isFeedModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 shadow-2xl border border-slate-100 space-y-5 max-h-[90vh] overflow-y-auto text-xs">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
                  <Radio className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-slate-900">
                    Real-Time Dynamic Product Feeds
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Auto-synced XML feeds for Meta DPA &amp; Google Merchant Center
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsFeedModalOpen(false)}
                className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Storefront Domain Configuration */}
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-800 flex items-center gap-1.5">
                  <Globe className="w-4 h-4 text-blue-600" />
                  Storefront Domain &amp; Brand Settings
                </span>
                <span className="text-[10px] text-slate-500">Used for product links in ads</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-1">
                    Storefront Website URL
                  </label>
                  <input
                    type="url"
                    placeholder="https://yourbrand.com.bd"
                    value={feedWebsiteUrl}
                    onChange={(e) => setFeedWebsiteUrl(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 text-xs text-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-1">
                    Default Brand Name
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Urban Attire"
                    value={feedDefaultBrand}
                    onChange={(e) => setFeedDefaultBrand(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 text-xs text-slate-800"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={() =>
                    saveFeedMutation.mutate({
                      storeWebsiteUrl: feedWebsiteUrl || undefined,
                      defaultBrand: feedDefaultBrand || undefined,
                    })
                  }
                  disabled={saveFeedMutation.isPending}
                  className="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs transition shadow-sm disabled:opacity-50"
                >
                  {saveFeedMutation.isPending ? "Saving..." : "Save Domain"}
                </button>
              </div>
            </div>

            {/* Meta DPA Catalog Feed Box */}
            <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="h-6 w-6 rounded bg-blue-600 text-white flex items-center justify-center font-bold text-xs">
                    f
                  </div>
                  <span className="font-bold text-slate-900">Meta / Facebook Catalog Feed (DPA)</span>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 font-bold text-[10px]">
                  XML / RSS 2.0
                </span>
              </div>

              {/* Feed 1: In-Stock Only (Recommended) */}
              <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-emerald-900 text-[11px] flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                    In-Stock Only Feed (Smart Ad Guard — Recommended)
                  </span>
                  <span className="text-[9px] bg-emerald-600 text-white font-bold px-1.5 py-0.2 rounded">
                    Saves Ad Spend
                  </span>
                </div>
                <p className="text-[10px] text-emerald-800">
                  Filters out zero-inventory products automatically so Meta Dynamic Ads never spend budget on out-of-stock items.
                </p>
                <div className="flex items-center gap-2 bg-white p-2 rounded-lg border border-emerald-300">
                  <input
                    type="text"
                    readOnly
                    value={feedData?.urls?.facebookInStockOnlyUrl || "Loading URL..."}
                    className="flex-1 font-mono text-[10px] text-slate-700 bg-transparent focus:outline-none truncate"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (feedData?.urls?.facebookInStockOnlyUrl) {
                        navigator.clipboard.writeText(feedData.urls.facebookInStockOnlyUrl);
                        setCopiedFeedUrl("fb-instock");
                        setTimeout(() => setCopiedFeedUrl(null), 2000);
                      }
                    }}
                    className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[10px] flex items-center gap-1 transition"
                  >
                    {copiedFeedUrl === "fb-instock" ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedFeedUrl === "fb-instock" ? "Copied" : "Copy"}</span>
                  </button>
                </div>
              </div>

              {/* Feed 2: Full Catalog Feed */}
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                <span className="font-bold text-slate-700 text-[11px]">
                  All Products Feed (Includes Out-of-Stock marked as "out of stock")
                </span>
                <div className="flex items-center gap-2 bg-white p-2 rounded-lg border border-slate-200">
                  <input
                    type="text"
                    readOnly
                    value={feedData?.urls?.facebookFeedUrl || "Loading URL..."}
                    className="flex-1 font-mono text-[10px] text-slate-700 bg-transparent focus:outline-none truncate"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (feedData?.urls?.facebookFeedUrl) {
                        navigator.clipboard.writeText(feedData.urls.facebookFeedUrl);
                        setCopiedFeedUrl("fb-all");
                        setTimeout(() => setCopiedFeedUrl(null), 2000);
                      }
                    }}
                    className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-900 text-white font-bold text-[10px] flex items-center gap-1 transition"
                  >
                    {copiedFeedUrl === "fb-all" ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedFeedUrl === "fb-all" ? "Copied" : "Copy"}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Google Merchant Center Feed Box */}
            <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="h-6 w-6 rounded bg-amber-500 text-white flex items-center justify-center font-bold text-xs">
                    G
                  </div>
                  <span className="font-bold text-slate-900">Google Merchant Center Feed (Shopping Ads)</span>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 font-bold text-[10px]">
                  Google Shopping
                </span>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                <span className="font-bold text-slate-700 text-[11px]">
                  Google Feed URL (With Barcode GTIN &amp; Courier Shipping Rates)
                </span>
                <div className="flex items-center gap-2 bg-white p-2 rounded-lg border border-slate-200">
                  <input
                    type="text"
                    readOnly
                    value={feedData?.urls?.googleFeedUrl || "Loading URL..."}
                    className="flex-1 font-mono text-[10px] text-slate-700 bg-transparent focus:outline-none truncate"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (feedData?.urls?.googleFeedUrl) {
                        navigator.clipboard.writeText(feedData.urls.googleFeedUrl);
                        setCopiedFeedUrl("google");
                        setTimeout(() => setCopiedFeedUrl(null), 2000);
                      }
                    }}
                    className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-900 text-white font-bold text-[10px] flex items-center gap-1 transition"
                  >
                    {copiedFeedUrl === "google" ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedFeedUrl === "google" ? "Copied" : "Copy"}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Setup Instructions */}
            <div className="p-4 rounded-2xl bg-slate-900 text-slate-200 space-y-2 text-[11px]">
              <span className="font-bold text-white block">How to Setup in Meta Commerce Manager:</span>
              <ol className="list-decimal list-inside space-y-1 text-slate-300">
                <li>Go to <span className="font-mono text-emerald-400">business.facebook.com/commerce</span> and select your Catalog.</li>
                <li>Navigate to <strong>Catalogue &gt; Data Sources &gt; Data Feeds</strong>.</li>
                <li>Select <strong>Scheduled Feed</strong> and paste the copied Feed URL above.</li>
                <li>Set refresh schedule to <strong>Daily (e.g. 02:00 AM)</strong> or <strong>Hourly</strong>.</li>
              </ol>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
