"use client";

import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import {
  Tag,
  Plus,
  Percent,
  DollarSign,
  Truck,
  CheckCircle2,
  AlertCircle,
  Copy,
  Check,
  Calendar,
  Users,
  Search,
  Trash2,
  Power,
  RefreshCw,
  Calculator,
  ArrowRight,
  Sparkles,
} from "lucide-react";

interface Coupon {
  Id: string;
  Code: string;
  DiscountType: "PERCENTAGE" | "FLAT" | "FREE_SHIPPING";
  DiscountValue: number;
  MaxDiscountAmount: number | null;
  MinOrderAmount: number;
  TotalUsageLimit: number | null;
  UsageLimitPerCustomer: number;
  CurrentUsageCount: number;
  StartDate: string;
  EndDate: string | null;
  IsActive: boolean;
  CreatedAt: string;
}

export default function CouponsPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "EXPIRED" | "INACTIVE">("ALL");
  const [page, setPage] = useState(1);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [notification, setNotification] = useState<{ type: "success" | "error"; message: string } | null>(null);

  // Form State
  const [code, setCode] = useState("");
  const [discountType, setDiscountType] = useState<"PERCENTAGE" | "FLAT" | "FREE_SHIPPING">("PERCENTAGE");
  const [discountValue, setDiscountValue] = useState<number>(10);
  const [maxDiscountAmount, setMaxDiscountAmount] = useState<string>("");
  const [minOrderAmount, setMinOrderAmount] = useState<number>(0);
  const [totalUsageLimit, setTotalUsageLimit] = useState<string>("");
  const [usageLimitPerCustomer, setUsageLimitPerCustomer] = useState<number>(1);
  const [endDate, setEndDate] = useState<string>("");
  const [isActive, setIsActive] = useState(true);

  // Coupon Simulator State
  const [simCode, setSimCode] = useState("");
  const [simAmount, setSimAmount] = useState<number>(1800);
  const [simDelivery, setSimDelivery] = useState<number>(70);
  const [simPhone, setSimPhone] = useState("01712345678");
  const [simResult, setSimResult] = useState<any>(null);
  const [simLoading, setSimLoading] = useState(false);

  // Fetch Coupons
  const { data, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ["coupons", { page, search, statusFilter }],
    queryFn: async () => {
      const res = await api.get("/coupons", {
        params: {
          page,
          limit: 20,
          search: search || undefined,
          status: statusFilter,
        },
      });
      return res.data?.data;
    },
  });

  const coupons: Coupon[] = data?.items || [];
  const pagination = data?.pagination || { page: 1, total: 0, totalPages: 1 };

  // Create Coupon Mutation
  const createMutation = useMutation({
    mutationFn: async (payload: any) => {
      const res = await api.post("/coupons", payload);
      return res.data?.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["coupons"] });
      setNotification({ type: "success", message: `Coupon "${code}" created successfully!` });
      setIsModalOpen(false);
      resetForm();
    },
    onError: (err: any) => {
      setNotification({
        type: "error",
        message: err.response?.data?.message || err.message || "Failed to create coupon.",
      });
    },
  });

  // Toggle Active Mutation
  const toggleMutation = useMutation({
    mutationFn: async ({ id, isActive }: { id: string; isActive: boolean }) => {
      const res = await api.put(`/coupons/${id}`, { isActive });
      return res.data?.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["coupons"] });
      setNotification({ type: "success", message: "Coupon status updated." });
    },
    onError: (err: any) => {
      setNotification({
        type: "error",
        message: err.response?.data?.message || "Failed to update status.",
      });
    },
  });

  // Delete Mutation
  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await api.delete(`/coupons/${id}`);
      return res.data?.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["coupons"] });
      setNotification({ type: "success", message: "Coupon deleted successfully." });
    },
    onError: (err: any) => {
      setNotification({
        type: "error",
        message: err.response?.data?.message || "Failed to delete coupon.",
      });
    },
  });

  const resetForm = () => {
    setCode("");
    setDiscountType("PERCENTAGE");
    setDiscountValue(10);
    setMaxDiscountAmount("");
    setMinOrderAmount(0);
    setTotalUsageLimit("");
    setUsageLimitPerCustomer(1);
    setEndDate("");
    setIsActive(true);
  };

  const handleCopy = (couponCode: string) => {
    navigator.clipboard.writeText(couponCode);
    setCopiedCode(couponCode);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const handleSimulate = async () => {
    if (!simCode.trim()) return;
    setSimLoading(true);
    setSimResult(null);
    try {
      const res = await api.post("/coupons/validate", {
        code: simCode.trim().toUpperCase(),
        orderAmount: Number(simAmount) || 0,
        deliveryFee: Number(simDelivery) || 0,
        customerPhone: simPhone,
      });
      setSimResult(res.data?.data);
    } catch (err: any) {
      setSimResult({
        valid: false,
        message: err.response?.data?.message || "Validation failed.",
      });
    } finally {
      setSimLoading(false);
    }
  };

  const totalActive = coupons.filter((c) => c.IsActive).length;
  const totalRedemptions = coupons.reduce((sum, c) => sum + (c.CurrentUsageCount || 0), 0);

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Toast Notification */}
      {notification && (
        <div
          className={`p-4 rounded-xl flex items-center justify-between shadow-lg transition-all ${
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
            <span>Marketing</span>
            <span>/</span>
            <span className="text-blue-600 font-semibold">Promotion Engine</span>
          </div>
          <h1 className="text-2xl font-black tracking-tight text-slate-900 flex items-center gap-2.5">
            <Tag className="w-6 h-6 text-blue-600" />
            <span>Coupon &amp; Offer Manager</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Create percentage or flat discount coupons. Validated across Web Checkout, Facebook Messenger and WhatsApp Bots.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => refetch()}
            disabled={isRefetching}
            className="p-2.5 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-700 transition-all"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${isRefetching ? "animate-spin text-blue-600" : ""}`} />
          </button>
          <button
            onClick={() => setIsModalOpen(true)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-md shadow-blue-600/20 transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>Create Coupon</span>
          </button>
        </div>
      </div>

      {/* Quick KPI Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-sm flex items-center justify-between">
          <div>
            <div className="text-[11px] font-medium text-slate-500">Active Coupons</div>
            <div className="text-2xl font-black text-slate-900 mt-0.5">{totalActive}</div>
            <div className="text-[10px] text-emerald-600 font-semibold mt-1 flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <span>Omnichannel Live</span>
            </div>
          </div>
          <div className="h-10 w-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
            <Tag className="w-5 h-5" />
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-sm flex items-center justify-between">
          <div>
            <div className="text-[11px] font-medium text-slate-500">Total Redemptions</div>
            <div className="text-2xl font-black text-slate-900 mt-0.5">{totalRedemptions}</div>
            <div className="text-[10px] text-slate-400 mt-1">Orders with coupon</div>
          </div>
          <div className="h-10 w-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
            <Percent className="w-5 h-5" />
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-sm flex items-center justify-between">
          <div>
            <div className="text-[11px] font-medium text-slate-500">Bot Auto-Reply Hook</div>
            <div className="text-2xl font-black text-emerald-600 mt-0.5">Active</div>
            <div className="text-[10px] text-slate-400 mt-1">Messenger &amp; WhatsApp</div>
          </div>
          <div className="h-10 w-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center font-bold">
            <Sparkles className="w-5 h-5" />
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-sm flex items-center justify-between">
          <div>
            <div className="text-[11px] font-medium text-slate-500">Fraud Prevention</div>
            <div className="text-2xl font-black text-slate-900 mt-0.5">1-Per-Phone</div>
            <div className="text-[10px] text-emerald-600 font-semibold mt-1">Abuse Blocked</div>
          </div>
          <div className="h-10 w-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center font-bold">
            <Users className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Real-time Coupon Simulator Widget */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 rounded-2xl p-5 text-white shadow-lg space-y-4 text-xs">
        <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
          <div className="flex items-center gap-2">
            <Calculator className="w-4 h-4 text-blue-400" />
            <h3 className="font-bold text-sm">Coupon Simulator &amp; Tester</h3>
          </div>
          <span className="text-[10px] text-slate-400">Test coupon validation logic live</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div>
            <label className="block text-[10px] font-bold text-slate-300 mb-1">Coupon Code</label>
            <input
              type="text"
              placeholder="e.g. SUMMER20"
              value={simCode}
              onChange={(e) => setSimCode(e.target.value.toUpperCase())}
              className="w-full px-3 py-2 rounded-xl bg-white/10 border border-white/15 focus:outline-none focus:ring-2 focus:ring-blue-400 font-mono text-white text-xs"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-300 mb-1">Order Amount (৳)</label>
            <input
              type="number"
              value={simAmount}
              onChange={(e) => setSimAmount(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl bg-white/10 border border-white/15 focus:outline-none focus:ring-2 focus:ring-blue-400 font-mono text-white text-xs"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-300 mb-1">Customer Phone</label>
            <input
              type="text"
              value={simPhone}
              onChange={(e) => setSimPhone(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-white/10 border border-white/15 focus:outline-none focus:ring-2 focus:ring-blue-400 font-mono text-white text-xs"
            />
          </div>

          <div className="flex items-end">
            <button
              type="button"
              onClick={handleSimulate}
              disabled={simLoading || !simCode.trim()}
              className="w-full py-2 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 font-bold transition-all shadow-md shadow-blue-600/30 flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {simLoading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <ArrowRight className="w-3.5 h-3.5" />}
              <span>Test Coupon</span>
            </button>
          </div>
        </div>

        {simResult && (
          <div
            className={`p-3.5 rounded-xl border text-xs flex items-center justify-between ${
              simResult.valid
                ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-200"
                : "bg-rose-500/15 border-rose-500/40 text-rose-200"
            }`}
          >
            <div>
              <p className="font-bold">{simResult.message}</p>
              {simResult.valid && (
                <p className="text-[11px] text-slate-300 mt-0.5">
                  Order: ৳{simAmount} + Delivery: ৳{simDelivery} - Discount: ৳{simResult.discountAmount} = <strong>Net Payable: ৳{simResult.netPayable}</strong>
                </p>
              )}
            </div>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                simResult.valid ? "bg-emerald-500/20 text-emerald-300" : "bg-rose-500/20 text-rose-300"
              }`}
            >
              {simResult.valid ? "VALID" : "INVALID"}
            </span>
          </div>
        )}
      </div>

      {/* Filters & Search */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Search by coupon code..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
          />
        </div>

        <div className="flex items-center gap-1.5">
          {(["ALL", "ACTIVE", "EXPIRED", "INACTIVE"] as const).map((s) => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              className={`px-3 py-1.5 rounded-xl font-bold transition-all text-xs ${
                statusFilter === s
                  ? "bg-blue-600 text-white shadow-sm"
                  : "bg-slate-100 hover:bg-slate-200 text-slate-600"
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* Coupons Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden text-xs">
        {isLoading ? (
          <div className="p-12 text-center">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-blue-600 border-t-transparent mx-auto mb-3" />
            <p className="text-slate-500 font-semibold">Loading promotions...</p>
          </div>
        ) : coupons.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <div className="h-12 w-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
              <Tag className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-bold text-slate-800 text-sm">No coupons found</h3>
              <p className="text-slate-500 text-xs mt-0.5">
                Create promotional discount codes for festivals, flash sales, or bot auto-replies.
              </p>
            </div>
            <button
              onClick={() => setIsModalOpen(true)}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold transition-all inline-flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              <span>Create First Coupon</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-slate-50 border-b border-slate-200/80 font-bold text-slate-600 uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="py-3.5 px-4">Coupon Code</th>
                  <th className="py-3.5 px-4">Discount</th>
                  <th className="py-3.5 px-4">Min. Order</th>
                  <th className="py-3.5 px-4">Usage / Limit</th>
                  <th className="py-3.5 px-4">Validity</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {coupons.map((c) => {
                  const isExpired = c.EndDate && new Date(c.EndDate) < new Date();
                  const usagePercent =
                    c.TotalUsageLimit && c.TotalUsageLimit > 0
                      ? Math.min(100, Math.round((c.CurrentUsageCount / c.TotalUsageLimit) * 100))
                      : 0;

                  return (
                    <tr key={c.Id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-black text-sm text-slate-900 bg-slate-100 px-2.5 py-1 rounded-lg border border-slate-200">
                            {c.Code}
                          </span>
                          <button
                            onClick={() => handleCopy(c.Code)}
                            title="Copy Code"
                            className="text-slate-400 hover:text-slate-600 p-1"
                          >
                            {copiedCode === c.Code ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <span className="font-bold text-slate-900">
                          {c.DiscountType === "PERCENTAGE" && `${c.DiscountValue}% OFF`}
                          {c.DiscountType === "FLAT" && `৳${c.DiscountValue} FLAT`}
                          {c.DiscountType === "FREE_SHIPPING" && "FREE DELIVERY"}
                        </span>
                        {c.MaxDiscountAmount && (
                          <div className="text-[10px] text-slate-400">Cap: ৳{c.MaxDiscountAmount}</div>
                        )}
                      </td>

                      <td className="py-3 px-4 text-slate-600 font-mono">
                        {c.MinOrderAmount > 0 ? `৳${c.MinOrderAmount}` : "None"}
                      </td>

                      <td className="py-3 px-4">
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-[11px] font-mono">
                            <span>{c.CurrentUsageCount}</span>
                            <span className="text-slate-400">
                              {c.TotalUsageLimit ? `/ ${c.TotalUsageLimit}` : "(Unlimited)"}
                            </span>
                          </div>
                          {c.TotalUsageLimit && (
                            <div className="w-24 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
                                  usagePercent >= 90 ? "bg-rose-500" : "bg-blue-600"
                                }`}
                                style={{ width: `${usagePercent}%` }}
                              />
                            </div>
                          )}
                        </div>
                      </td>

                      <td className="py-3 px-4 text-[11px] text-slate-500">
                        {c.EndDate ? (
                          <div className={isExpired ? "text-rose-600 font-semibold" : ""}>
                            Expires: {new Date(c.EndDate).toLocaleDateString("en-GB")}
                          </div>
                        ) : (
                          <span className="text-slate-400">No Expiry</span>
                        )}
                      </td>

                      <td className="py-3 px-4">
                        <button
                          onClick={() => toggleMutation.mutate({ id: c.Id, isActive: !c.IsActive })}
                          disabled={toggleMutation.isPending}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold tracking-wide transition-all ${
                            c.IsActive && !isExpired
                              ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200"
                              : "bg-slate-100 text-slate-500 hover:bg-slate-200"
                          }`}
                        >
                          <Power className="w-3 h-3" />
                          <span>{c.IsActive && !isExpired ? "ACTIVE" : isExpired ? "EXPIRED" : "PAUSED"}</span>
                        </button>
                      </td>

                      <td className="py-3 px-4 text-right">
                        <button
                          onClick={() => {
                            if (confirm(`Are you sure you want to delete coupon ${c.Code}?`)) {
                              deleteMutation.mutate(c.Id);
                            }
                          }}
                          disabled={deleteMutation.isPending}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-all"
                          title="Delete Coupon"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create Coupon Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-lg w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 sticky top-0 bg-white">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
                  <Tag className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">Create New Coupon</h3>
                  <p className="text-[11px] text-slate-500">Configure promotion code &amp; validation rules</p>
                </div>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 font-bold text-sm"
              >
                ✕
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                createMutation.mutate({
                  code,
                  discountType,
                  discountValue: Number(discountValue),
                  maxDiscountAmount: maxDiscountAmount ? Number(maxDiscountAmount) : null,
                  minOrderAmount: Number(minOrderAmount) || 0,
                  totalUsageLimit: totalUsageLimit ? Number(totalUsageLimit) : null,
                  usageLimitPerCustomer: Number(usageLimitPerCustomer) || 1,
                  endDate: endDate ? new Date(endDate).toISOString() : null,
                  isActive,
                });
              }}
              className="space-y-4 text-xs"
            >
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Coupon Code <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. SUMMER20, EID100, FREE70"
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\s+/g, "").toUpperCase())}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 font-mono font-bold text-slate-800 uppercase"
                />
              </div>

              {/* Discount Type Selector */}
              <div>
                <label className="block font-bold text-slate-700 mb-1.5">Discount Type</label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setDiscountType("PERCENTAGE")}
                    className={`p-2.5 rounded-xl border flex items-center justify-center gap-1.5 font-bold transition-all ${
                      discountType === "PERCENTAGE"
                        ? "border-blue-600 bg-blue-50 text-blue-700 shadow-sm"
                        : "border-slate-200 text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    <Percent className="w-3.5 h-3.5" />
                    <span>Percentage (%)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setDiscountType("FLAT")}
                    className={`p-2.5 rounded-xl border flex items-center justify-center gap-1.5 font-bold transition-all ${
                      discountType === "FLAT"
                        ? "border-blue-600 bg-blue-50 text-blue-700 shadow-sm"
                        : "border-slate-200 text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    <DollarSign className="w-3.5 h-3.5" />
                    <span>Flat (৳)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setDiscountType("FREE_SHIPPING")}
                    className={`p-2.5 rounded-xl border flex items-center justify-center gap-1.5 font-bold transition-all ${
                      discountType === "FREE_SHIPPING"
                        ? "border-blue-600 bg-blue-50 text-blue-700 shadow-sm"
                        : "border-slate-200 text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    <Truck className="w-3.5 h-3.5" />
                    <span>Free Shipping</span>
                  </button>
                </div>
              </div>

              {/* Discount Value & Max Cap */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {discountType !== "FREE_SHIPPING" && (
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      {discountType === "PERCENTAGE" ? "Discount Percentage (%)" : "Flat Amount (৳)"}
                      <span className="text-rose-500 ml-0.5">*</span>
                    </label>
                    <input
                      type="number"
                      required
                      min="1"
                      max={discountType === "PERCENTAGE" ? "100" : undefined}
                      value={discountValue}
                      onChange={(e) => setDiscountValue(Number(e.target.value))}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 font-mono text-slate-800"
                    />
                  </div>
                )}

                {discountType === "PERCENTAGE" && (
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      Max Discount Cap (৳) (Optional)
                    </label>
                    <input
                      type="number"
                      placeholder="e.g. 500 (No limit if blank)"
                      value={maxDiscountAmount}
                      onChange={(e) => setMaxDiscountAmount(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 font-mono text-slate-800"
                    />
                  </div>
                )}
              </div>

              {/* Minimum Order Amount */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Minimum Order Value (৳)
                  </label>
                  <input
                    type="number"
                    min="0"
                    placeholder="0 for no minimum"
                    value={minOrderAmount}
                    onChange={(e) => setMinOrderAmount(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 font-mono text-slate-800"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Usage Limit Per Customer
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={usageLimitPerCustomer}
                    onChange={(e) => setUsageLimitPerCustomer(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 font-mono text-slate-800"
                  />
                  <p className="text-[10px] text-slate-400 mt-0.5">Matched by customer phone number</p>
                </div>
              </div>

              {/* Total Usage Limit & End Date */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Total Uses Cap (Optional)
                  </label>
                  <input
                    type="number"
                    min="1"
                    placeholder="e.g. 100 uses total"
                    value={totalUsageLimit}
                    onChange={(e) => setTotalUsageLimit(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 font-mono text-slate-800"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Expiry Date (Optional)
                  </label>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 text-slate-800"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-600 font-bold hover:bg-slate-50 transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createMutation.isPending}
                  className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold shadow-md shadow-blue-600/20 transition-all flex items-center gap-2"
                >
                  {createMutation.isPending ? (
                    <>
                      <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Creating...</span>
                    </>
                  ) : (
                    <span>Create Coupon</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
