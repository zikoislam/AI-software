"use client";

import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import {
  Clock,
  Send,
  Settings,
  ShoppingBag,
  CheckCircle2,
  AlertCircle,
  TrendingUp,
  Tag,
  Phone,
  MessageSquare,
  RefreshCw,
  X,
  Check,
  Percent,
  Play,
  ArrowRight,
} from "lucide-react";

export default function IncompleteOrdersPage() {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [page, setPage] = useState(1);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Settings Modal State
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [settingsForm, setSettingsForm] = useState<any>({
    isAutoRecoveryEnabled: true,
    stage1DelayMinutes: 60,
    stage1Template: "",
    stage2DelayHours: 24,
    stage2Template: "",
    stage2CouponCode: "SAVE50",
  });

  // Manual Dispatch Modal State
  const [selectedOrderForDispatch, setSelectedOrderForDispatch] = useState<any | null>(null);
  const [dispatchStage, setDispatchStage] = useState<"STAGE1" | "STAGE2">("STAGE1");
  const [customMsg, setCustomMsg] = useState("");

  // 1. Fetch Incomplete Orders
  const { data, isLoading, refetch, isFetching } = useQuery({
    queryKey: ["incomplete-orders", statusFilter, page],
    queryFn: async () => {
      const params: any = { page, limit: 25 };
      if (statusFilter !== "ALL") params.status = statusFilter;
      const res = await api.get("/incomplete-orders", { params });
      return res.data?.data;
    },
    refetchInterval: 30_000,
  });

  // 2. Fetch Settings
  const { data: settingsData } = useQuery({
    queryKey: ["incomplete-order-settings"],
    queryFn: async () => {
      const res = await api.get("/incomplete-orders/settings");
      return res.data?.data;
    },
  });

  // Update Settings Mutation
  const updateSettingsMutation = useMutation({
    mutationFn: async (payload: any) => {
      const res = await api.put("/incomplete-orders/settings", payload);
      return res.data;
    },
    onSuccess: () => {
      setActionMessage("রিকভারি সেটিংস সফলভাবে আপডেট হয়েছে!");
      setTimeout(() => setActionMessage(null), 4000);
      setIsSettingsOpen(false);
      queryClient.invalidateQueries({ queryKey: ["incomplete-order-settings"] });
    },
    onError: (err: any) => {
      setActionError(err.response?.data?.error?.message || "সেটিংস আপডেট করতে সমস্যা হয়েছে");
      setTimeout(() => setActionError(null), 4000);
    },
  });

  // Dispatch Recovery Mutation
  const dispatchMutation = useMutation({
    mutationFn: async ({ id, stage, customMessage }: { id: string; stage: "STAGE1" | "STAGE2"; customMessage?: string }) => {
      const res = await api.post(`/incomplete-orders/${id}/recover`, { stage, customMessage });
      return res.data;
    },
    onSuccess: (data) => {
      setActionMessage(`রিকভারি মেসেজ সফলভাবে কাস্টমারকে পাঠানো হয়েছে! (${data?.data?.recipient || ""})`);
      setTimeout(() => setActionMessage(null), 4000);
      setSelectedOrderForDispatch(null);
      setCustomMsg("");
      queryClient.invalidateQueries({ queryKey: ["incomplete-orders"] });
    },
    onError: (err: any) => {
      setActionError(err.response?.data?.error?.message || "মেসেজ পাঠাতে সমস্যা হয়েছে");
      setTimeout(() => setActionError(null), 4000);
    },
  });

  // Run Scheduled Automation Mutation
  const runScheduledMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post("/incomplete-orders/process-scheduled");
      return res.data;
    },
    onSuccess: (res) => {
      const { stage1Dispatched, stage2Dispatched } = res.data || {};
      setActionMessage(`স্বয়ংক্রিয় রিকভারি সম্পন্ন: ${stage1Dispatched} টি Stage 1 এবং ${stage2Dispatched} টি Stage 2 মেসেজ পাঠানো হয়েছে!`);
      setTimeout(() => setActionMessage(null), 5000);
      queryClient.invalidateQueries({ queryKey: ["incomplete-orders"] });
    },
    onError: (err: any) => {
      setActionError(err.response?.data?.error?.message || "অটোমেশন রান করতে সমস্যা হয়েছে");
      setTimeout(() => setActionError(null), 4000);
    },
  });

  const kpi = data?.kpi || {
    totalAbandonedCount: 0,
    totalPotentialRevenue: 0,
    recoveredCount: 0,
    recoveredRevenue: 0,
    pendingRecoveryCount: 0,
    conversionRatePercent: 0,
  };

  const items = data?.items || [];
  const pagination = data?.pagination || { page: 1, limit: 25, total: 0, totalPages: 0 };

  const openSettings = () => {
    if (settingsData) {
      setSettingsForm(settingsData);
    }
    setIsSettingsOpen(true);
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header & Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-gradient-to-tr from-amber-500 to-orange-600 text-white rounded-xl shadow-md shadow-orange-500/20">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900 tracking-tight">
                Incomplete Orders (ইনকমপ্লিট ও ড্রপ-অফ অর্ডার)
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                মেসেঞ্জার ও সাইটে অর্ডার শুরু করে চলে যাওয়া কাস্টমারদের ১ ঘণ্টা ও ২৪ ঘণ্টার স্বয়ংক্রিয় রিকভারি
              </p>
            </div>
          </div>
        </div>

        {/* Global Action Notifications */}
        {actionMessage && (
          <div className="px-4 py-2 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-full text-xs font-bold flex items-center gap-2 animate-in fade-in">
            <Check className="w-4 h-4 text-emerald-600" />
            <span>{actionMessage}</span>
          </div>
        )}
        {actionError && (
          <div className="px-4 py-2 bg-rose-50 border border-rose-200 text-rose-800 rounded-full text-xs font-bold flex items-center gap-2 animate-in fade-in">
            <AlertCircle className="w-4 h-4 text-rose-600" />
            <span>{actionError}</span>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => runScheduledMutation.mutate()}
            disabled={runScheduledMutation.isPending}
            className="px-3.5 py-1.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold rounded-full shadow-sm flex items-center gap-1.5 transition active:scale-95"
            title="১ ঘণ্টা ও ২৪ ঘণ্টার পেন্ডিং মেসেজগুলো এখনই পাঠিয়ে দিন"
          >
            <Play className="w-3.5 h-3.5 text-amber-600" />
            <span>{runScheduledMutation.isPending ? "রানিং..." : "Run Recovery Now"}</span>
          </button>

          <button
            onClick={openSettings}
            className="px-4 py-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-full shadow-sm flex items-center gap-1.5 transition active:scale-95"
          >
            <Settings className="w-3.5 h-3.5 text-slate-300" />
            <span>রিকভারি সেটিংস</span>
          </button>
        </div>
      </div>

      {/* KPI Statistic Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Abandoned */}
        <div className="bg-white rounded-3xl p-5 border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.02)] flex items-center justify-between">
          <div>
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              মোট ড্রপ-অফ অর্ডার
            </span>
            <div className="text-2xl font-black text-slate-900 mt-1">
              {kpi.totalAbandonedCount} টি
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              অসম্পূর্ণ চেকআউট কার্ট
            </div>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-amber-50 flex items-center justify-center text-amber-600 shrink-0 shadow-inner">
            <Clock className="w-6 h-6" />
          </div>
        </div>

        {/* Potential Lost Revenue */}
        <div className="bg-white rounded-3xl p-5 border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.02)] flex items-center justify-between">
          <div>
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              সম্ভাব্য সেলস ভ্যালু
            </span>
            <div className="text-2xl font-black text-rose-600 mt-1">
              ৳{kpi.totalPotentialRevenue.toLocaleString()}
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              {kpi.pendingRecoveryCount} টি রিকভারিযোগ্য
            </div>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-rose-50 flex items-center justify-center text-rose-600 shrink-0 shadow-inner">
            <ShoppingBag className="w-6 h-6" />
          </div>
        </div>

        {/* Recovered Orders */}
        <div className="bg-white rounded-3xl p-5 border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.02)] flex items-center justify-between">
          <div>
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              সফলভাবে উদ্ধারকৃত সেলস
            </span>
            <div className="text-2xl font-black text-emerald-600 mt-1">
              ৳{kpi.recoveredRevenue.toLocaleString()}
            </div>
            <div className="text-[11px] text-emerald-600/80 font-medium mt-0.5">
              {kpi.recoveredCount} টি অর্ডার উদ্ধার
            </div>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 flex items-center justify-center text-emerald-600 shrink-0 shadow-inner">
            <CheckCircle2 className="w-6 h-6" />
          </div>
        </div>

        {/* Conversion Rate */}
        <div className="bg-white rounded-3xl p-5 border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.02)] flex items-center justify-between">
          <div>
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              রিকভারি সাকসেস রেট
            </span>
            <div className="text-2xl font-black text-indigo-600 mt-1">
              {kpi.conversionRatePercent}%
            </div>
            <div className="text-[11px] text-indigo-500 font-medium mt-0.5">
              ড্রপ-অফ থেকে অর্ডারে রূপান্তর
            </div>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-indigo-50 flex items-center justify-center text-indigo-600 shrink-0 shadow-inner">
            <TrendingUp className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Filter Tabs & Incomplete Orders Table */}
      <div className="bg-white rounded-3xl border border-slate-100 shadow-[0_4px_25px_rgba(0,0,0,0.03)] overflow-hidden">
        <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            {(["ALL", "ABANDONED", "STAGE1_SENT", "STAGE2_SENT", "RECOVERED"] as const).map((s) => (
              <button
                key={s}
                onClick={() => {
                  setStatusFilter(s);
                  setPage(1);
                }}
                className={`px-3 py-1 rounded-full text-xs font-semibold transition ${
                  statusFilter === s
                    ? "bg-slate-900 text-white font-bold"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {s === "ALL"
                  ? "All"
                  : s === "ABANDONED"
                  ? "Waiting"
                  : s === "STAGE1_SENT"
                  ? "1h Sent"
                  : s === "STAGE2_SENT"
                  ? "24h Offer Sent"
                  : "Recovered"}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => refetch()}
              className="p-1.5 border border-slate-200 hover:bg-slate-100 rounded-full text-slate-600 transition"
              title="রিফ্রেশ করুন"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50/70 border-b border-slate-100 text-slate-400 font-semibold uppercase tracking-wider text-[10px]">
                <th className="py-3 px-4">Customer & Channel</th>
                <th className="py-3 px-4">Cart Products</th>
                <th className="py-3 px-4 text-right">Cart Total</th>
                <th className="py-3 px-4">Drop-off Stage</th>
                <th className="py-3 px-4">Abandoned At</th>
                <th className="py-3 px-4 text-center">Recovery Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    <div className="w-6 h-6 border-2 border-amber-600 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                    <span>ইনকমপ্লিট অর্ডার ডাটা লোড হচ্ছে...</span>
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400 text-xs">
                    কোনো ইনকমপ্লিট বা ড্রপ-অফ অর্ডার পাওয়া যায়নি।
                  </td>
                </tr>
              ) : (
                items.map((order: any) => {
                  const isRecovered = order.status === "RECOVERED";
                  return (
                    <tr key={order.id} className="hover:bg-slate-50/70 transition">
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-900">{order.customerName}</div>
                        <div className="text-[10px] text-slate-400 font-mono flex items-center gap-1.5 mt-0.5">
                          <span className="bg-slate-100 px-1.5 py-0.5 rounded text-[9px] font-bold text-slate-600">
                            {order.platform}
                          </span>
                          {order.customerPhone && (
                            <span className="flex items-center gap-1">
                              <Phone className="w-2.5 h-2.5 text-slate-400" />
                              {order.customerPhone}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-slate-800 line-clamp-1">
                          {order.cartItems?.[0]?.title || "Product"}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {order.cartItems?.length > 1
                            ? `+${order.cartItems.length - 1} more items`
                            : `Qty: ${order.cartItems?.[0]?.quantity || 1} ${order.cartItems?.[0]?.size ? `(${order.cartItems[0].size})` : ""}`}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-bold text-slate-900">
                        ৳{order.totalAmount.toLocaleString()}
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-700">
                          {order.dropoffStage === "AWAITING_CONFIRMATION"
                            ? "কনফার্মেশন বাকি"
                            : "ঠিকানা/তথ্য বাকি"}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-slate-500 text-[11px]">
                        {new Date(order.abandonedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                        <div className="text-[10px] text-slate-400 font-mono">
                          {new Date(order.abandonedAt).toLocaleDateString()}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                            isRecovered
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : order.status === "STAGE2_SENT"
                              ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                              : order.status === "STAGE1_SENT"
                              ? "bg-blue-50 text-blue-700 border-blue-200"
                              : "bg-amber-50 text-amber-700 border-amber-200"
                          }`}
                        >
                          {order.status === "RECOVERED"
                            ? "✅ RECOVERED"
                            : order.status === "STAGE2_SENT"
                            ? "24h Offer Sent"
                            : order.status === "STAGE1_SENT"
                            ? "1h Reminder Sent"
                            : "Waiting"}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right space-x-1.5">
                        {!isRecovered && (
                          <>
                            {/* Send 1h Gentle Reminder */}
                            {order.status === "ABANDONED" && (
                              <button
                                onClick={() => {
                                  setSelectedOrderForDispatch(order);
                                  setDispatchStage("STAGE1");
                                  setCustomMsg("");
                                }}
                                className="px-2.5 py-1 bg-amber-50 hover:bg-amber-100 text-amber-800 rounded-full text-[10px] font-bold border border-amber-200/60 transition active:scale-95 inline-flex items-center gap-1"
                                title="১ ঘণ্টার রিমাইন্ডার মেসেজ পাঠান"
                              >
                                <Send className="w-2.5 h-2.5" />
                                <span>১ ঘণ্টার রিমাইন্ডার</span>
                              </button>
                            )}

                            {/* Send 24h Incentive Offer */}
                            {(order.status === "STAGE1_SENT" || order.status === "ABANDONED") && (
                              <button
                                onClick={() => {
                                  setSelectedOrderForDispatch(order);
                                  setDispatchStage("STAGE2");
                                  setCustomMsg("");
                                }}
                                className="px-2.5 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-full text-[10px] font-bold border border-indigo-200/60 transition active:scale-95 inline-flex items-center gap-1"
                                title="২৪ ঘণ্টার স্পেশাল কুপন অফার পাঠান"
                              >
                                <Tag className="w-2.5 h-2.5" />
                                <span>২৪ ঘণ্টার অফার</span>
                              </button>
                            )}
                          </>
                        )}
                        {isRecovered && (
                          <span className="text-[11px] font-bold text-emerald-600">
                            অর্ডারে রূপান্তরিত হয়েছে
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* MODAL 1: RECOVERY SETTINGS (1h & 24h AUTOMATION)                          */}
      {/* ========================================================================= */}
      {isSettingsOpen && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Settings className="w-5 h-5 text-indigo-600" />
                  <span>ইনকমপ্লিট অর্ডার রিকভারি সেটিংস</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  ১ ঘণ্টা ও ২৪ ঘণ্টার স্বয়ংক্রিয় রিকভারি মেসেজ ও স্পেশাল কুপন
                </p>
              </div>
              <button
                onClick={() => setIsSettingsOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              {/* Enable toggle */}
              <div className="flex items-center justify-between p-3 bg-slate-50 rounded-2xl border border-slate-100">
                <div>
                  <div className="font-bold text-slate-800">স্বয়ংক্রিয় রিকভারি মেসেঞ্জার অটোমেশন</div>
                  <div className="text-[11px] text-slate-400">
                    নির্দিষ্ট সময় পর স্বয়ংক্রিয়ভাবে মেসেজ ও অফার পাঠাবে
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={settingsForm.isAutoRecoveryEnabled}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, isAutoRecoveryEnabled: e.target.checked })
                  }
                  className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500"
                />
              </div>

              {/* Stage 1 Settings */}
              <div className="p-3.5 bg-amber-50/50 rounded-2xl border border-amber-200/60 space-y-2">
                <div className="flex justify-between items-center">
                  <span className="font-bold text-amber-900 flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-amber-600" />
                    Stage 1: প্রথম রিমাইন্ডার (১ ঘণ্টা পর)
                  </span>
                  <div className="flex items-center gap-1 font-mono font-bold text-slate-700">
                    <input
                      type="number"
                      value={settingsForm.stage1DelayMinutes}
                      onChange={(e) =>
                        setSettingsForm({ ...settingsForm, stage1DelayMinutes: Number(e.target.value) })
                      }
                      className="w-16 px-2 py-0.5 border border-slate-300 rounded text-center"
                    />
                    <span>মিনিট</span>
                  </div>
                </div>

                <div>
                  <label className="text-[11px] text-slate-600 block mb-1">
                    মেসেজ টেমপ্লেট (Placeholder: {"{{name}}"}, {"{{product}}"}, {"{{total}}"}):
                  </label>
                  <textarea
                    rows={3}
                    value={settingsForm.stage1Template}
                    onChange={(e) => setSettingsForm({ ...settingsForm, stage1Template: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/30"
                  />
                </div>
              </div>

              {/* Stage 2 Settings */}
              <div className="p-3.5 bg-indigo-50/50 rounded-2xl border border-indigo-200/60 space-y-2">
                <div className="flex justify-between items-center">
                  <span className="font-bold text-indigo-900 flex items-center gap-1.5">
                    <Tag className="w-4 h-4 text-indigo-600" />
                    Stage 2: বিশেষ কুপন সহ তাগিদ (২৪ ঘণ্টা পর)
                  </span>
                  <div className="flex items-center gap-1 font-mono font-bold text-slate-700">
                    <input
                      type="number"
                      value={settingsForm.stage2DelayHours}
                      onChange={(e) =>
                        setSettingsForm({ ...settingsForm, stage2DelayHours: Number(e.target.value) })
                      }
                      className="w-16 px-2 py-0.5 border border-slate-300 rounded text-center"
                    />
                    <span>ঘণ্টা</span>
                  </div>
                </div>

                <div>
                  <label className="text-[11px] text-slate-600 block mb-1">
                    কুপন কোড (কুপন ইঞ্জিন থেকে):
                  </label>
                  <input
                    type="text"
                    value={settingsForm.stage2CouponCode || ""}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, stage2CouponCode: e.target.value })
                    }
                    placeholder="SAVE50"
                    className="w-full px-3 py-1.5 border border-slate-200 rounded-xl bg-white font-mono font-bold uppercase focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                  />
                </div>

                <div>
                  <label className="text-[11px] text-slate-600 block mb-1">
                    মেসেজ টেমপ্লেট (Placeholder: {"{{name}}"}, {"{{product}}"}, {"{{coupon}}"}):
                  </label>
                  <textarea
                    rows={3}
                    value={settingsForm.stage2Template}
                    onChange={(e) => setSettingsForm({ ...settingsForm, stage2Template: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => setIsSettingsOpen(false)}
                className="px-4 py-2 border border-slate-200 rounded-full text-xs font-bold text-slate-600 hover:bg-slate-100 transition"
              >
                বাতিল
              </button>
              <button
                onClick={() => updateSettingsMutation.mutate(settingsForm)}
                disabled={updateSettingsMutation.isPending}
                className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-full text-xs font-bold shadow-md shadow-indigo-500/20 transition flex items-center gap-1.5"
              >
                <Check className="w-3.5 h-3.5" />
                <span>{updateSettingsMutation.isPending ? "সেভ হচ্ছে..." : "সেটিংস সংরক্ষণ করুন"}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 2: MANUAL DISPATCH CONFIRMATION                                     */}
      {/* ========================================================================= */}
      {selectedOrderForDispatch && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Send className="w-5 h-5 text-indigo-600" />
                  <span>রিকভারি মেসেজ পাঠান</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5 font-mono">
                  {selectedOrderForDispatch.customerName} ({selectedOrderForDispatch.customerPhone || selectedOrderForDispatch.customerSenderId})
                </p>
              </div>
              <button
                onClick={() => setSelectedOrderForDispatch(null)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100 space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-500">নির্বাচিত পণ্য:</span>
                  <span className="font-bold text-slate-800">{selectedOrderForDispatch.cartItems?.[0]?.title || "Product"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">কার্ট ভ্যালু:</span>
                  <span className="font-mono font-bold text-slate-900">৳{selectedOrderForDispatch.totalAmount.toLocaleString()}</span>
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">রিকভারি স্টেজ:</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => setDispatchStage("STAGE1")}
                    className={`py-2 px-3 rounded-xl font-bold border transition ${
                      dispatchStage === "STAGE1"
                        ? "bg-amber-50 text-amber-800 border-amber-300"
                        : "bg-slate-50 text-slate-600 border-slate-200"
                    }`}
                  >
                    Stage 1 (১ ঘণ্টার রিমাইন্ডার)
                  </button>
                  <button
                    onClick={() => setDispatchStage("STAGE2")}
                    className={`py-2 px-3 rounded-xl font-bold border transition ${
                      dispatchStage === "STAGE2"
                        ? "bg-indigo-50 text-indigo-800 border-indigo-300"
                        : "bg-slate-50 text-slate-600 border-slate-200"
                    }`}
                  >
                    Stage 2 (২৪ ঘণ্টার কুপন)
                  </button>
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">কাস্টম মেসেজ (ঐচ্ছিক):</label>
                <textarea
                  rows={3}
                  value={customMsg}
                  onChange={(e) => setCustomMsg(e.target.value)}
                  placeholder="ডিফল্ট টেমপ্লেটের পরিবর্তে অন্য কিছু লিখতে চাইলে এখানে লিখুন..."
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => setSelectedOrderForDispatch(null)}
                className="px-4 py-2 border border-slate-200 rounded-full text-xs font-bold text-slate-600 hover:bg-slate-100 transition"
              >
                বাতিল
              </button>
              <button
                onClick={() =>
                  dispatchMutation.mutate({
                    id: selectedOrderForDispatch.id,
                    stage: dispatchStage,
                    customMessage: customMsg || undefined,
                  })
                }
                disabled={dispatchMutation.isPending}
                className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-full text-xs font-bold shadow-md shadow-indigo-500/20 transition flex items-center gap-1.5"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{dispatchMutation.isPending ? "পাঠানো হচ্ছে..." : "এখনই পাঠান"}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
