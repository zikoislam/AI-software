"use client";

import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useLanguage } from "@/lib/language-context";
import {
  Star,
  Settings,
  CheckCircle2,
  AlertCircle,
  MessageSquare,
  ThumbsUp,
  ThumbsDown,
  Filter,
  Search,
  RefreshCw,
  X,
  Check,
  Send,
  Sparkles,
  Phone,
  Package,
} from "lucide-react";

export default function ReviewsPage() {
  const queryClient = useQueryClient();
  const { language } = useLanguage();
  const isEn = language === "en";

  const [statusFilter, setStatusFilter] = useState("ALL");
  const [ratingFilter, setRatingFilter] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Settings Modal State
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [settingsForm, setSettingsForm] = useState<any>({
    isAutoRequestEnabled: true,
    requestDelayMinutes: 30,
    autoApproveRatingsGte: 4,
    reviewPromptTemplate: "",
    thankYouMessage: "",
  });

  // 1. Fetch Reviews
  const { data, isLoading, refetch } = useQuery({
    queryKey: ["reviews", statusFilter, ratingFilter, search, page],
    queryFn: async () => {
      const params: any = { page, limit: 25 };
      if (statusFilter !== "ALL") params.status = statusFilter;
      if (ratingFilter !== null) params.rating = ratingFilter;
      if (search.trim()) params.search = search.trim();
      const res = await api.get("/reviews", { params });
      return res.data?.data;
    },
    refetchInterval: 30_000,
  });

  // 2. Fetch Settings
  const { data: settingsData } = useQuery({
    queryKey: ["review-settings"],
    queryFn: async () => {
      const res = await api.get("/reviews/settings");
      return res.data?.data;
    },
  });

  // Moderate Review Mutation
  const moderateMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: "APPROVED" | "REJECTED" | "FLAGGED" }) => {
      const res = await api.patch(`/reviews/${id}/moderate`, { status });
      return res.data;
    },
    onSuccess: (_, vars) => {
      setActionMessage(
        vars.status === "APPROVED"
          ? (isEn ? "Review approved and published to website!" : "রিভিউটি অনুমোদিত হয়েছে এবং ওয়েবসাইটে প্রদর্শিত হবে!")
          : (isEn ? "Review rejected." : "রিভিউটি রিজেক্ট করা হয়েছে।")
      );
      setTimeout(() => setActionMessage(null), 4000);
      queryClient.invalidateQueries({ queryKey: ["reviews"] });
    },
    onError: (err: any) => {
      setActionError(
        err.response?.data?.error?.message ||
          (isEn ? "Failed to moderate review" : "রিভিউ মডারেশন সম্পন্ন করতে সমস্যা হয়েছে")
      );
      setTimeout(() => setActionError(null), 4000);
    },
  });

  // Update Settings Mutation
  const updateSettingsMutation = useMutation({
    mutationFn: async (payload: any) => {
      const res = await api.put("/reviews/settings", payload);
      return res.data;
    },
    onSuccess: () => {
      setActionMessage(
        isEn
          ? "Review automation settings saved successfully!"
          : "রিভিউ সেটিংস সফলভাবে সংরক্ষণ করা হয়েছে!"
      );
      setTimeout(() => setActionMessage(null), 4000);
      setIsSettingsOpen(false);
      queryClient.invalidateQueries({ queryKey: ["review-settings"] });
    },
    onError: (err: any) => {
      setActionError(
        err.response?.data?.error?.message ||
          (isEn ? "Failed to update review settings" : "সেটিংস আপডেট করতে সমস্যা হয়েছে")
      );
      setTimeout(() => setActionError(null), 4000);
    },
  });

  // Run Batch Delivered Review Requests
  const processDeliveredMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post("/reviews/process-delivered");
      return res.data;
    },
    onSuccess: (res) => {
      setActionMessage(
        isEn
          ? `Success: Sent rating requests to ${res.data?.reviewRequestsSent || 0} customers!`
          : `সফল: ${res.data?.reviewRequestsSent || 0} জন কাস্টমারকে নতুন রেটিং রিকোয়েস্ট মেসেজ পাঠানো হয়েছে!`
      );
      setTimeout(() => setActionMessage(null), 5000);
      queryClient.invalidateQueries({ queryKey: ["reviews"] });
    },
    onError: (err: any) => {
      setActionError(
        err.response?.data?.error?.message ||
          (isEn ? "Failed to send review requests" : "রিকোয়েস্ট পাঠাতে সমস্যা হয়েছে")
      );
      setTimeout(() => setActionError(null), 4000);
    },
  });

  const kpi = data?.kpi || {
    totalReviews: 0,
    averageRating: 0,
    pendingApprovalCount: 0,
    approvedCount: 0,
    distribution: { star5: 0, star4: 0, star3: 0, star2: 0, star1: 0 },
  };

  const reviews = data?.items || [];
  const pagination = data?.pagination || { page: 1, limit: 25, total: 0, totalPages: 0 };

  const openSettings = () => {
    if (settingsData) {
      setSettingsForm(settingsData);
    }
    setIsSettingsOpen(true);
  };

  const renderStars = (rating: number) => {
    return (
      <div className="flex items-center gap-0.5">
        {[1, 2, 3, 4, 5].map((star) => (
          <Star
            key={star}
            className={`w-3.5 h-3.5 ${
              star <= rating ? "fill-amber-400 text-amber-400" : "fill-slate-200 text-slate-200"
            }`}
          />
        ))}
      </div>
    );
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header & Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-gradient-to-tr from-amber-400 to-yellow-600 text-white rounded-xl shadow-md shadow-amber-500/20">
              <Star className="w-5 h-5 fill-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900 tracking-tight">
                {isEn ? "Rating & Customer Reviews Engine" : "Rating & Review Engine (কাস্টমার রিভিউ ও রেটিং)"}
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                {isEn
                  ? "Post-delivery automated 1-5 star feedback collection & storefront moderation panel"
                  : "কুরিয়ারে ডেলিভারির পর স্বয়ংক্রিয় ১-৫ স্টার রেটিং সংগ্রহ ও ওয়েবসাইট মডারেশন প্যানেল"}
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

        {/* Actions */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => processDeliveredMutation.mutate()}
            disabled={processDeliveredMutation.isPending}
            className="px-3.5 py-1.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold rounded-full shadow-sm flex items-center gap-1.5 transition active:scale-95"
            title={isEn ? "Send rating request to customers with delivered parcels" : "ডেলিভার্ড হওয়া পার্সেলগুলোর জন্য রিভিউ রিকোয়েস্ট পাঠান"}
          >
            <Send className="w-3.5 h-3.5 text-amber-600" />
            <span>
              {processDeliveredMutation.isPending
                ? (isEn ? "Sending..." : "পাঠানো হচ্ছে...")
                : (isEn ? "Send Review Requests" : "Send Review Requests")}
            </span>
          </button>

          <button
            onClick={openSettings}
            className="px-4 py-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-full shadow-sm flex items-center gap-1.5 transition active:scale-95"
          >
            <Settings className="w-3.5 h-3.5 text-slate-300" />
            <span>{isEn ? "Automation Settings" : "অটোমেশন সেটিংস"}</span>
          </button>
        </div>
      </div>

      {/* Rating Analytics KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Average Rating */}
        <div className="bg-white rounded-3xl p-5 border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.02)] flex items-center justify-between">
          <div>
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              {isEn ? "Average Rating" : "গড় কাস্টমার রেটিং"}
            </span>
            <div className="text-3xl font-black text-slate-900 mt-1 flex items-baseline gap-1.5">
              <span>{kpi.averageRating}</span>
              <span className="text-sm font-bold text-slate-400">/ 5.0</span>
            </div>
            <div className="mt-1">{renderStars(Math.round(kpi.averageRating))}</div>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-amber-50 flex items-center justify-center text-amber-500 shrink-0 shadow-inner">
            <Star className="w-6 h-6 fill-amber-400 text-amber-400" />
          </div>
        </div>

        {/* Total Reviews */}
        <div className="bg-white rounded-3xl p-5 border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.02)] flex items-center justify-between">
          <div>
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              {isEn ? "Total Reviews" : "মোট কাস্টমার রিভিউ"}
            </span>
            <div className="text-2xl font-black text-slate-900 mt-1">
              {isEn ? `${kpi.totalReviews}` : `${kpi.totalReviews} টি`}
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              {isEn ? `${kpi.approvedCount} published on website` : `${kpi.approvedCount} টি ওয়েবসাইটে প্রকাশিত`}
            </div>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-blue-50 flex items-center justify-center text-blue-600 shrink-0 shadow-inner">
            <MessageSquare className="w-6 h-6" />
          </div>
        </div>

        {/* Pending Approval */}
        <div className="bg-white rounded-3xl p-5 border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.02)] flex items-center justify-between">
          <div>
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              {isEn ? "Pending Approval" : "অনুমোদনের অপেক্ষায় (Pending)"}
            </span>
            <div className="text-2xl font-black text-amber-600 mt-1">
              {isEn ? `${kpi.pendingApprovalCount}` : `${kpi.pendingApprovalCount} টি`}
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              {isEn ? "Verify and approve for website" : "যাচাই করে ওয়েবসাইটে অনুমোদন করুন"}
            </div>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-amber-50 flex items-center justify-center text-amber-600 shrink-0 shadow-inner">
            <Sparkles className="w-6 h-6" />
          </div>
        </div>

        {/* 5-Star Breakdown */}
        <div className="bg-white rounded-3xl p-5 border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.02)] flex items-center justify-between">
          <div>
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              {isEn ? "5-Star Positive Reviews" : "৫-স্টার পজিティブ রিভিউ"}
            </span>
            <div className="text-2xl font-black text-emerald-600 mt-1">
              {isEn ? `${kpi.distribution.star5}` : `${kpi.distribution.star5} টি`}
            </div>
            <div className="text-[11px] text-emerald-600/80 font-medium mt-0.5">
              {kpi.totalReviews > 0
                ? (isEn
                    ? `${Math.round((kpi.distribution.star5 / kpi.totalReviews) * 100)}% satisfied customers`
                    : `${Math.round((kpi.distribution.star5 / kpi.totalReviews) * 100)}% কাস্টমার সন্তুষ্ট`)
                : "0%"}
            </div>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 flex items-center justify-center text-emerald-600 shrink-0 shadow-inner">
            <ThumbsUp className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Filter Bar & Reviews Table */}
      <div className="bg-white rounded-3xl border border-slate-100 shadow-[0_4px_25px_rgba(0,0,0,0.03)] overflow-hidden">
        <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            {(["ALL", "APPROVED", "PENDING", "REJECTED"] as const).map((s) => (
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
                {s === "ALL" ? "All Reviews" : s === "APPROVED" ? "Approved" : s === "PENDING" ? "Pending" : "Rejected"}
              </button>
            ))}

            {/* Rating Stars Filter */}
            <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-full px-2 py-0.5 text-xs font-medium text-slate-700">
              <button
                onClick={() => setRatingFilter(null)}
                className={`px-2 py-0.5 rounded-full ${ratingFilter === null ? "bg-amber-100 font-bold text-amber-900" : ""}`}
              >
                All ★
              </button>
              {[5, 4, 3, 2, 1].map((r) => (
                <button
                  key={r}
                  onClick={() => setRatingFilter(r)}
                  className={`px-1.5 py-0.5 rounded-full ${ratingFilter === r ? "bg-amber-100 font-bold text-amber-900" : ""}`}
                >
                  {r}★
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => refetch()}
              className="p-1.5 border border-slate-200 hover:bg-slate-100 rounded-full text-slate-600 transition"
              title={isEn ? "Refresh" : "রিফ্রেশ করুন"}
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50/70 border-b border-slate-100 text-slate-400 font-semibold uppercase tracking-wider text-[10px]">
                <th className="py-3 px-4">{isEn ? "Customer" : "Customer"}</th>
                <th className="py-3 px-4">{isEn ? "Product & Order" : "Product & Order"}</th>
                <th className="py-3 px-4">{isEn ? "Rating" : "Rating"}</th>
                <th className="py-3 px-4">{isEn ? "Feedback / Review" : "Feedback / Review"}</th>
                <th className="py-3 px-4 text-center">{isEn ? "Status" : "Status"}</th>
                <th className="py-3 px-4 text-right">{isEn ? "Moderation Actions" : "Moderation Actions"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    <div className="w-6 h-6 border-2 border-amber-600 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                    <span>{isEn ? "Loading reviews..." : "রিভিউ লোড হচ্ছে..."}</span>
                  </td>
                </tr>
              ) : reviews.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400 text-xs">
                    {isEn ? "No reviews found." : "কোনো রিভিউ পাওয়া যায়নি।"}
                  </td>
                </tr>
              ) : (
                reviews.map((r: any) => (
                  <tr key={r.id} className="hover:bg-slate-50/70 transition">
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-900">{r.customerName}</div>
                      <div className="text-[10px] text-slate-400 font-mono flex items-center gap-1">
                        <Phone className="w-2.5 h-2.5 text-slate-400" />
                        <span>{r.customerPhone || "—"}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-800 line-clamp-1">
                        {r.productTitle || "Product"}
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono">
                        #{r.orderNumber} · {r.channel}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-1.5">
                        {renderStars(r.rating)}
                        <span className="font-bold text-slate-700 font-mono">{r.rating}.0</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 max-w-xs">
                      <p className="text-slate-700 italic line-clamp-2">
                        {r.reviewText
                          ? `"${r.reviewText}"`
                          : (isEn ? "(Rating submitted without text comments)" : "(রেটিং দেওয়া হয়েছে, কোনো টেক্সট মন্তব্য নেই)")}
                      </p>
                      <span className="text-[10px] text-slate-400">
                        {new Date(r.createdAt).toLocaleDateString()}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                          r.status === "APPROVED"
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : r.status === "PENDING"
                            ? "bg-amber-50 text-amber-700 border-amber-200"
                            : "bg-rose-50 text-rose-700 border-rose-200"
                        }`}
                      >
                        {r.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right space-x-1.5">
                      {r.status !== "APPROVED" && (
                        <button
                          onClick={() => moderateMutation.mutate({ id: r.id, status: "APPROVED" })}
                          disabled={moderateMutation.isPending}
                          className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded-full text-[10px] font-bold border border-emerald-200/60 transition active:scale-95 inline-flex items-center gap-1"
                          title={isEn ? "Approve Review" : "রিভিউ অনুমোদন করুন"}
                        >
                          <Check className="w-3 h-3" />
                          <span>Approve</span>
                        </button>
                      )}

                      {r.status !== "REJECTED" && (
                        <button
                          onClick={() => moderateMutation.mutate({ id: r.id, status: "REJECTED" })}
                          disabled={moderateMutation.isPending}
                          className="px-2.5 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded-full text-[10px] font-bold border border-rose-200/60 transition active:scale-95 inline-flex items-center gap-1"
                          title={isEn ? "Reject Review" : "রিভিউ বাতিল করুন"}
                        >
                          <X className="w-3 h-3" />
                          <span>Reject</span>
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* MODAL: REVIEW AUTOMATION SETTINGS                                         */}
      {/* ========================================================================= */}
      {isSettingsOpen && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Settings className="w-5 h-5 text-amber-500" />
                  <span>{isEn ? "Post-Delivery Review Automation Settings" : "পোস্ট-ডেলিভারি রিভিউ অটোমেশন সেটিংস"}</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {isEn
                    ? "Automated rating request prompts and thank-you templates"
                    : "কুরিয়ার পার্সেল ডেলিভারির পর স্বয়ংক্রিয় রিভিউ মেসেজ ও ধন্যবাদ বার্তা"}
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
              {/* Auto Request Toggle */}
              <div className="flex items-center justify-between p-3 bg-slate-50 rounded-2xl border border-slate-100">
                <div>
                  <div className="font-bold text-slate-800">
                    {isEn ? "Automated Post-Delivery Review Request" : "স্বয়ংক্রিয় পোস্ট-ডেলিভারি রিভিউ রিকোয়েস্ট"}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {isEn
                      ? "Automatically dispatch WhatsApp rating prompt after courier delivery"
                      : "কুরিয়ারে ডেলিভার্ড হওয়ার নির্দিষ্ট সময় পর হোয়াটসঅ্যাপে রেটিং চাইতে মেসেজ যাবে"}
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={settingsForm.isAutoRequestEnabled}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, isAutoRequestEnabled: e.target.checked })
                  }
                  className="w-4 h-4 rounded text-amber-500 focus:ring-amber-400"
                />
              </div>

              {/* Delay and Auto-Approve */}
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100">
                  <label className="font-bold text-slate-700 block mb-1">
                    {isEn ? "Delay after delivery (minutes):" : "ডেলিভারির কত মিনিট পর পাঠাবে:"}
                  </label>
                  <div className="flex items-center gap-1 font-mono font-bold">
                    <input
                      type="number"
                      value={settingsForm.requestDelayMinutes}
                      onChange={(e) =>
                        setSettingsForm({ ...settingsForm, requestDelayMinutes: Number(e.target.value) })
                      }
                      className="w-full px-2 py-1 border border-slate-200 rounded-lg text-center bg-white"
                    />
                    <span>{isEn ? "min" : "মিনিট"}</span>
                  </div>
                </div>

                <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100">
                  <label className="font-bold text-slate-700 block mb-1">
                    {isEn ? "Auto-Approve Star Rating:" : "অটো-অ্যাপ্রুভ স্টার রেটিং:"}
                  </label>
                  <select
                    value={settingsForm.autoApproveRatingsGte}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, autoApproveRatingsGte: Number(e.target.value) })
                    }
                    className="w-full px-2 py-1 border border-slate-200 rounded-lg bg-white font-bold"
                  >
                    <option value={5}>{isEn ? "5 Stars (Only 5-star)" : "৫ স্টার (শুধুমাত্র 5-star)"}</option>
                    <option value={4}>{isEn ? "4 & 5 Stars (4-5 stars)" : "৪ ও ৫ স্টার (4-5 stars)"}</option>
                    <option value={3}>{isEn ? "3 Stars or above" : "৩ স্টার বা তার বেশি"}</option>
                  </select>
                </div>
              </div>

              {/* Prompt Template */}
              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  {isEn
                    ? "Rating Request Message Template (Placeholder: {{name}}, {{orderNumber}}):"
                    : "রেটিং চাওয়ার মেসেজ টেমপ্লেট (Placeholder: {{name}}, {{orderNumber}}):"}
                </label>
                <textarea
                  rows={3}
                  value={settingsForm.reviewPromptTemplate}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, reviewPromptTemplate: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                />
              </div>

              {/* Thank you message */}
              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  {isEn ? "Thank You Message after Rating:" : "রিভিউ পাওয়ার পর ধন্যবাদ বার্তা:"}
                </label>
                <textarea
                  rows={2}
                  value={settingsForm.thankYouMessage}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, thankYouMessage: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => setIsSettingsOpen(false)}
                className="px-4 py-2 border border-slate-200 rounded-full text-xs font-bold text-slate-600 hover:bg-slate-100 transition"
              >
                {isEn ? "Cancel" : "বাতিল"}
              </button>
              <button
                onClick={() => updateSettingsMutation.mutate(settingsForm)}
                disabled={updateSettingsMutation.isPending}
                className="px-5 py-2 bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white rounded-full text-xs font-bold shadow-md shadow-amber-500/20 transition flex items-center gap-1.5"
              >
                <Check className="w-3.5 h-3.5" />
                <span>
                  {updateSettingsMutation.isPending
                    ? (isEn ? "Saving..." : "সেভ হচ্ছে...")
                    : (isEn ? "Save Settings" : "সেটিংস সংরক্ষণ করুন")}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
