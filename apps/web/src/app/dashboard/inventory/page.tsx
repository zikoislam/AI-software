"use client";

import React, { useState, useMemo, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { Pagination } from "@/components/pagination";
import { LoadingState, EmptyState, ErrorState } from "@/components/states";
import {
  Boxes,
  AlertTriangle,
  Plus,
  RefreshCw,
  X,
  PackageCheck,
  Layers,
  Search,
  Filter,
  CheckCircle2,
  TrendingDown,
  Check,
} from "lucide-react";

export default function InventoryPage() {
  const queryClient = useQueryClient();
  const [selectedVariant, setSelectedVariant] = useState<any | null>(null);
  const [adjustmentQuantity, setAdjustmentQuantity] = useState<number>(10);
  const [adjustmentType, setAdjustmentType] = useState<"RESTOCK" | "DAMAGE_WRITEOFF" | "OVERRIDE" | "DEDUCT">("RESTOCK");
  const [adjustmentNotes, setAdjustmentNotes] = useState<string>("Regular warehouse restock");
  const [message, setMessage] = useState<string | null>(null);
  const [mutationError, setMutationError] = useState<string | null>(null);

  // Server-side filters & pagination
  const [searchInput, setSearchInput] = useState<string>("");
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [stockStatusFilter, setStockStatusFilter] = useState<"ALL" | "HEALTHY" | "LOW_STOCK" | "OUT_OF_STOCK">("ALL");
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebouncedValue(searchInput, 350);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, selectedCategory, stockStatusFilter]);

  // Query paginated SKU variants joined with product metadata (server-side)
  const {
    data,
    isLoading,
    isError,
    error,
    isFetching,
    refetch,
  } = useQuery({
    queryKey: ["product-variants", debouncedSearch, selectedCategory, stockStatusFilter, page],
    queryFn: async () => {
      const params: any = { page, limit: 20 };
      if (selectedCategory !== "ALL") params.category = selectedCategory;
      if (debouncedSearch.trim()) params.search = debouncedSearch.trim();
      if (stockStatusFilter !== "ALL") params.stockStatus = stockStatusFilter;
      const res = await api.get("/products/variants", { params });
      return {
        items: res.data?.data || [],
        pagination: res.data?.pagination || { page, limit: 20, total: 0, totalPages: 0 },
        summary: res.data?.summary || { totalSkus: 0, healthyStock: 0, lowStock: 0, outOfStock: 0 },
        categories: res.data?.categories || [],
      };
    },
    refetchInterval: 30_000,
  });

  // Atomic Stock Adjustment Mutation
  const restockMutation = useMutation({
    mutationFn: async () => {
      const res = await api.patch(`/products/variants/${selectedVariant.id}/stock`, {
        quantity: Number(adjustmentQuantity),
        adjustmentType,
        reason: adjustmentNotes,
      });
      return res.data;
    },
    onSuccess: () => {
      setMessage(`Successfully updated stock for SKU '${selectedVariant.sku}'.`);
      setSelectedVariant(null);
      setMutationError(null);
      setTimeout(() => setMessage(null), 4000);
      queryClient.invalidateQueries({ queryKey: ["product-variants"] });
      queryClient.invalidateQueries({ queryKey: ["products"] });
    },
    onError: (err: any) => {
      setMutationError(err.response?.data?.error?.message || err.message);
    },
  });

  const filteredVariants: any[] = data?.items || [];
  const pagination = data?.pagination || { page: 1, limit: 20, total: 0, totalPages: 0 };
  const summary = data?.summary || { totalSkus: 0, healthyStock: 0, lowStock: 0, outOfStock: 0 };
  const categories: string[] = data?.categories || [];

  // Calculated preview of new stock
  const previewNewStock = useMemo(() => {
    if (!selectedVariant) return 0;
    const current = selectedVariant.stockQuantity || 0;
    const qty = Math.abs(Number(adjustmentQuantity) || 0);

    switch (adjustmentType) {
      case "RESTOCK":
        return current + qty;
      case "OVERRIDE":
        return Number(adjustmentQuantity) || 0;
      case "DAMAGE_WRITEOFF":
      case "DEDUCT":
        return Math.max(0, current - qty);
      default:
        return current;
    }
  }, [selectedVariant, adjustmentQuantity, adjustmentType]);

  return (
    <div className="space-y-6 max-w-[1600px] mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">Product Catalog & Atomic Stock Control</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Server-side paginated SKU inventory, synchronized with Online Channels, WhatsApp orders &amp; Retail POS
          </p>
        </div>

        <button
          onClick={() => refetch()}
          disabled={isFetching}
          className="px-3.5 py-1.5 bg-white border border-slate-200/80 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-full shadow-sm flex items-center gap-1.5 transition active:scale-95"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? "animate-spin text-indigo-600" : ""}`} />
          <span>Sync Catalog</span>
        </button>
      </div>

      {/* 4 Stat Pillows — real server-side summary counts (filter-aware) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.02)] flex items-center justify-between">
          <div>
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              Total Active SKUs
            </span>
            <div className="text-2xl font-black text-slate-900 mt-0.5">{summary.totalSkus}</div>
            <div className="text-[10px] text-slate-500 font-medium mt-0.5">Across all product lines</div>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-indigo-50 flex items-center justify-center text-indigo-600 shrink-0">
            <Layers className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.02)] flex items-center justify-between">
          <div>
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              Healthy Stock (&ge; 5)
            </span>
            <div className="text-2xl font-black text-emerald-600 mt-0.5">{summary.healthyStock}</div>
            <div className="text-[10px] text-emerald-600 font-bold mt-0.5">✓ Ready for dispatch</div>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-emerald-50 flex items-center justify-center text-emerald-600 shrink-0">
            <PackageCheck className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.02)] flex items-center justify-between">
          <div>
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              Low Stock Alert (&lt; 5)
            </span>
            <div className="text-2xl font-black text-amber-600 mt-0.5">{summary.lowStock}</div>
            <div className="text-[10px] text-amber-700 font-bold mt-0.5">● Reorder suggested</div>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-amber-50 flex items-center justify-center text-amber-600 shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.02)] flex items-center justify-between">
          <div>
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              Depleted Stock (0)
            </span>
            <div className="text-2xl font-black text-rose-600 mt-0.5">{summary.outOfStock}</div>
            <div className="text-[10px] text-rose-600 font-bold mt-0.5">● Backorders blocked</div>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-rose-50 flex items-center justify-center text-rose-600 shrink-0">
            <TrendingDown className="w-5 h-5" />
          </div>
        </div>
      </div>

      {message && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-2xl text-xs font-semibold flex items-center gap-2 animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{message}</span>
        </div>
      )}

      {/* Filter & Search Bar */}
      <div className="bg-white p-3.5 rounded-2xl border border-slate-100 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2 flex-1 max-w-md">
          <div className="relative w-full">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-2.5" />
            <input
              type="search"
              placeholder="Search by SKU, product name, or variant..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50/80 border border-slate-200/80 rounded-full focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:bg-white transition"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5">
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            <span className="text-xs font-semibold text-slate-500">Category:</span>
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="text-xs font-medium bg-slate-50/80 border border-slate-200/80 rounded-full px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 max-w-[180px]"
            >
              <option value="ALL">All Categories</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-xs font-semibold text-slate-500">Stock Status:</span>
            <select
              value={stockStatusFilter}
              onChange={(e) => setStockStatusFilter(e.target.value as any)}
              className="text-xs font-medium bg-slate-50/80 border border-slate-200/80 rounded-full px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            >
              <option value="ALL">All Stock Levels</option>
              <option value="HEALTHY">Healthy Stock (&ge; 5)</option>
              <option value="LOW_STOCK">Low Stock (&lt; 5)</option>
              <option value="OUT_OF_STOCK">Out of Stock (0)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Variants Table Card */}
      <div className="bg-white rounded-3xl border border-slate-100 shadow-[0_4px_25px_rgba(0,0,0,0.03)] overflow-hidden">
        <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Boxes className="w-4 h-4 text-indigo-600" />
            <span className="text-xs font-bold text-slate-700">SKU Variants</span>
            <span className="text-xs text-slate-400">({pagination.total} total)</span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50/60 border-b border-slate-100 text-slate-400 font-semibold uppercase tracking-wider text-[11px]">
                <th className="py-3.5 px-5">Product Title & Variant</th>
                <th className="py-3.5 px-4">SKU Code</th>
                <th className="py-3.5 px-4">Category</th>
                <th className="py-3.5 px-4">Unit Price</th>
                <th className="py-3.5 px-4">Available Stock</th>
                <th className="py-3.5 px-4">Inventory Health</th>
                <th className="py-3.5 px-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100/80">
              {isLoading ? (
                <tr>
                  <td colSpan={7}>
                    <LoadingState label="Loading product catalog..." />
                  </td>
                </tr>
              ) : isError ? (
                <tr>
                  <td colSpan={7}>
                    <ErrorState
                      message={(error as any)?.response?.data?.error?.message || (error as any)?.message || "Failed to load catalog"}
                      onRetry={() => refetch()}
                    />
                  </td>
                </tr>
              ) : filteredVariants.length === 0 ? (
                <tr>
                  <td colSpan={7}>
                    <EmptyState
                      title="No SKU variants match the filter criteria"
                      subtitle="Try clearing search or selecting a different stock status."
                    />
                  </td>
                </tr>
              ) : (
                filteredVariants.map((v) => {
                  const stock = v.stockQuantity || 0;
                  const isLow = stock > 0 && stock < 5;
                  const isOut = stock <= 0;

                  return (
                    <tr key={v.id} className="hover:bg-slate-50/70 transition">
                      <td className="py-3.5 px-5">
                        <div className="font-semibold text-slate-900">{v.productTitle}</div>
                        <div className="text-[11px] text-slate-400">
                          {v.title || "Standard Variant"}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-mono font-bold text-indigo-700 text-xs">
                        {v.sku}
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-600">
                          {v.category}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-slate-900">
                        ৳{Number(v.price || 0).toLocaleString()} BDT
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="font-mono font-black text-slate-900 text-sm">
                          {stock}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                            isOut
                              ? "bg-rose-50 text-rose-700 border border-rose-200/60"
                              : isLow
                              ? "bg-amber-50 text-amber-700 border border-amber-200/60"
                              : "bg-emerald-50 text-emerald-700 border border-emerald-200/60"
                          }`}
                        >
                          {isLow && <AlertTriangle className="w-3 h-3 shrink-0" />}
                          {isOut && <TrendingDown className="w-3 h-3 shrink-0" />}
                          {stock >= 5 && <Check className="w-3 h-3 shrink-0" />}
                          <span>{isOut ? "OUT OF STOCK" : isLow ? "LOW STOCK" : "HEALTHY"}</span>
                        </span>
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        <button
                          onClick={() => {
                            setSelectedVariant(v);
                            setAdjustmentQuantity(10);
                            setAdjustmentType("RESTOCK");
                            setAdjustmentNotes("Warehouse stock replenishment");
                            setMutationError(null);
                          }}
                          className="px-3 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200/60 rounded-full font-bold text-[11px] inline-flex items-center gap-1 transition active:scale-95"
                        >
                          <Plus className="w-3 h-3" />
                          <span>Adjust Stock</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {pagination.total > 0 && (
          <div className="p-4 border-t border-slate-100 bg-slate-50/40">
            <Pagination pagination={pagination} onPageChange={(p) => setPage(p)} />
          </div>
        )}
      </div>

      {/* ATOMIC STOCK ADJUSTMENT MODAL */}
      {selectedVariant && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Boxes className="w-5 h-5 text-indigo-600" />
                  <span>Atomic Stock Adjustment</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Product: <span className="font-bold text-slate-700">{selectedVariant.productTitle}</span>
                </p>
              </div>
              <button
                onClick={() => setSelectedVariant(null)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-100 flex items-center justify-between text-xs">
              <div>
                <div className="text-[11px] text-slate-400 uppercase font-semibold">SKU Identifier</div>
                <div className="font-mono font-bold text-indigo-700 text-sm">{selectedVariant.sku}</div>
              </div>
              <div className="text-right">
                <div className="text-[11px] text-slate-400 uppercase font-semibold">Current Count</div>
                <div className="font-mono font-black text-slate-900 text-lg">
                  {selectedVariant.stockQuantity || 0}
                </div>
              </div>
            </div>

            {mutationError && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{mutationError}</span>
              </div>
            )}

            <div className="space-y-3">
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Adjustment Action</label>
                <select
                  value={adjustmentType}
                  onChange={(e) => setAdjustmentType(e.target.value as any)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30 font-semibold"
                >
                  <option value="RESTOCK">RESTOCK (+ Add warehouse replenishment)</option>
                  <option value="DAMAGE_WRITEOFF">DAMAGE_WRITEOFF (- Transit / defective damage)</option>
                  <option value="OVERRIDE">OVERRIDE (= Set exact physical audit count)</option>
                  <option value="DEDUCT">DEDUCT (- Manual write-off / shrinkage)</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  {adjustmentType === "OVERRIDE" ? "Target Count (Absolute)" : "Quantity Delta (Units)"}
                </label>
                <input
                  type="number"
                  min={adjustmentType === "OVERRIDE" ? 0 : 1}
                  value={adjustmentQuantity}
                  onChange={(e) => setAdjustmentQuantity(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm font-mono font-bold border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                />
              </div>

              <div className="p-3 bg-indigo-50/70 border border-indigo-200/60 rounded-xl flex items-center justify-between text-xs">
                <span className="text-indigo-900 font-semibold flex items-center gap-1.5">
                  <span>Projected Stock:</span>
                </span>
                <span className="font-mono font-black text-indigo-700 text-sm">
                  {selectedVariant.stockQuantity || 0} → {previewNewStock} units
                </span>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Audit Trail Note</label>
                <input
                  type="text"
                  required
                  value={adjustmentNotes}
                  onChange={(e) => setAdjustmentNotes(e.target.value)}
                  placeholder="e.g. Returned from RTO package, physical stock check..."
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                />
              </div>
            </div>

            <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100">
              <button
                onClick={() => setSelectedVariant(null)}
                className="px-4 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold rounded-full transition"
              >
                Cancel
              </button>
              <button
                onClick={() => restockMutation.mutate()}
                disabled={restockMutation.isPending || !adjustmentNotes}
                className="px-5 py-2 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 disabled:opacity-50 text-white text-xs font-bold rounded-full shadow-md shadow-indigo-500/20 transition active:scale-95 flex items-center gap-1.5"
              >
                <Check className="w-3.5 h-3.5" />
                <span>{restockMutation.isPending ? "Updating Database..." : "Confirm Atomic Update"}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
