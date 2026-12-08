"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import { api } from "@/lib/api";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useLanguage } from "@/lib/language-context";
import { Pagination } from "@/components/pagination";
import { EmptyState, ErrorState, LoadingState } from "@/components/states";
import {
  Search,
  Filter,
  PhoneCall,
  Send,
  CheckCircle2,
  AlertCircle,
  Clock,
  RefreshCw,
  ShoppingBag,
  ShieldAlert,
  ShieldCheck,
  X,
  Phone,
  Shield,
  MessageSquare,
  AlertTriangle,
  UserX,
  Check,
  Printer,
  Plus,
} from "lucide-react";

function OrdersPageInner() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { language } = useLanguage();
  const isEn = language === "en";
  const urlSearch = searchParams.get("search") || "";

  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [searchInput, setSearchInput] = useState<string>(urlSearch);
  const [page, setPage] = useState<number>(1);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const debouncedSearch = useDebouncedValue(searchInput, 350);

  // Modal States
  const [selectedOrderForOtp, setSelectedOrderForOtp] = useState<any | null>(null);
  const [otpCode, setOtpCode] = useState<string>("");
  const [otpMethod, setOtpMethod] = useState<"WHATSAPP_TEXT" | "IVR_CALL">("WHATSAPP_TEXT");
  const [otpError, setOtpError] = useState<string | null>(null);

  const [selectedOrderForCall, setSelectedOrderForCall] = useState<any | null>(null);
  const [callOutcome, setCallOutcome] = useState<string>("CONFIRMED_BY_CUSTOMER");
  const [callNotes, setCallNotes] = useState<string>("Customer verified address and confirmed delivery.");

  const [selectedOrderForRisk, setSelectedOrderForRisk] = useState<any | null>(null);
  const [blacklistReason, setBlacklistReason] = useState<string>("Repeated fake orders / RTO refusal");

  // Manual Create Order Modal State
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [createCustomerName, setCreateCustomerName] = useState("");
  const [createCustomerPhone, setCreateCustomerPhone] = useState("");
  const [createCustomerAddress, setCreateCustomerAddress] = useState("");
  const [createDistrict, setCreateDistrict] = useState("Dhaka");
  const [createThana, setCreateThana] = useState("Mirpur");
  const [createChannel, setCreateChannel] = useState<"MANUAL" | "WEB" | "FACEBOOK_CHAT" | "WHATSAPP" | "POS_OFFLINE">("MANUAL");
  const [createVariantId, setCreateVariantId] = useState("");
  const [createQuantity, setCreateQuantity] = useState(1);
  const [createAdvancePaid, setCreateAdvancePaid] = useState(0);

  // Fetch product variants for dropdown
  const { data: variantsData } = useQuery({
    queryKey: ["variants-dropdown"],
    queryFn: async () => {
      const res = await api.get("/products/variants", { params: { page: 1, limit: 100 } });
      return res.data?.data || [];
    },
    enabled: isCreateModalOpen,
  });

  const createOrderMutation = useMutation({
    mutationFn: async (payload: any) => {
      const res = await api.post("/orders", payload);
      return res.data;
    },
    onSuccess: () => {
      setActionMessage(
        isEn
          ? "New direct order created successfully and synced with inventory!"
          : "নতুন অর্ডার সফলভাবে তৈরি হয়েছে এবং কুরিয়ার ও ইনভেন্টরির সাথে সিঙ্ক হয়েছে!"
      );
      setTimeout(() => setActionMessage(null), 4000);
      setIsCreateModalOpen(false);
      setCreateCustomerName("");
      setCreateCustomerPhone("");
      setCreateCustomerAddress("");
      setCreateVariantId("");
      setCreateQuantity(1);
      setCreateAdvancePaid(0);
      queryClient.invalidateQueries({ queryKey: ["orders"] });
    },
    onError: (err: any) => {
      setActionError(
        err.response?.data?.error?.message ||
        (isEn ? "Failed to create new order" : "অর্ডার তৈরি করতে সমস্যা হয়েছে")
      );
      setTimeout(() => setActionError(null), 4000);
    },
  });

  // Keep local search state in sync with ?search= from header search
  useEffect(() => {
    setSearchInput(urlSearch);
    setPage(1);
  }, [urlSearch]);

  // TanStack Query with 30s Background Polling (server-side search + pagination)
  const { data, isLoading, isError, error, dataUpdatedAt, refetch, isFetching } = useQuery({
    queryKey: ["orders", statusFilter, debouncedSearch, page],
    queryFn: async () => {
      const params: any = { page, limit: 20 };
      if (statusFilter !== "ALL") params.status = statusFilter;
      if (debouncedSearch.trim()) params.search = debouncedSearch.trim();
      const res = await api.get("/orders", { params });
      return {
        items: res.data?.data || [],
        pagination: res.data?.pagination || { page, limit: 20, total: 0, totalPages: 0 },
      };
    },
    refetchInterval: 30_000,
  });

  // 1. Dispatch OTP Mutation
  const otpDispatchMutation = useMutation({
    mutationFn: async ({ orderId, method }: { orderId: string; method: "WHATSAPP_TEXT" | "IVR_CALL" }) => {
      const res = await api.post(`/orders/${orderId}/dispatch-otp`, { method });
      return res.data;
    },
    onSuccess: (_, vars) => {
      setActionMessage(`OTP (${vars.method === "WHATSAPP_TEXT" ? "WhatsApp" : "IVR Call"}) sent successfully.`);
      setTimeout(() => setActionMessage(null), 4000);
      queryClient.invalidateQueries({ queryKey: ["orders"] });
    },
    onError: (err: any) => {
      setOtpError(err.response?.data?.error?.message || err.message);
    },
  });

  // 2. Verify OTP Mutation
  const otpVerifyMutation = useMutation({
    mutationFn: async ({ orderId, otpCode }: { orderId: string; otpCode: string }) => {
      const res = await api.post(`/orders/${orderId}/verify-otp`, { otpCode });
      return res.data;
    },
    onSuccess: () => {
      setActionMessage("OTP verified! Order successfully promoted to CONFIRMED.");
      setSelectedOrderForOtp(null);
      setOtpCode("");
      setOtpError(null);
      setTimeout(() => setActionMessage(null), 4000);
      queryClient.invalidateQueries({ queryKey: ["orders"] });
    },
    onError: (err: any) => {
      setOtpError(err.response?.data?.error?.message || "Invalid OTP code. Please check and try again.");
    },
  });

  // 3. Log Call Verification Mutation
  const callMutation = useMutation({
    mutationFn: async ({ orderId, outcome, notes }: { orderId: string; outcome: string; notes: string }) => {
      const res = await api.post(`/orders/${orderId}/verify-call`, {
        outcome,
        notes,
      });
      return res.data;
    },
    onSuccess: (data) => {
      const isConfirmed = callOutcome === "CONFIRMED_BY_CUSTOMER";
      setActionMessage(
        isConfirmed
          ? "Call logged: Order confirmed by customer and status updated!"
          : "CSR call verification record logged."
      );
      setSelectedOrderForCall(null);
      setTimeout(() => setActionMessage(null), 4000);
      queryClient.invalidateQueries({ queryKey: ["orders"] });
    },
    onError: (err: any) => {
      setActionError(`Call verification failed: ${err.response?.data?.error?.message || err.message}`);
      setTimeout(() => setActionError(null), 5000);
    },
  });

  // 4. Status Transition Mutation
  const statusMutation = useMutation({
    mutationFn: async ({ orderId, status }: { orderId: string; status: string }) => {
      const res = await api.patch(`/orders/${orderId}/status`, { status });
      return res.data;
    },
    onSuccess: () => {
      setActionMessage("Order status updated successfully.");
      setTimeout(() => setActionMessage(null), 4000);
      queryClient.invalidateQueries({ queryKey: ["orders"] });
    },
    onError: (err: any) => {
      setActionError(`Status update failed: ${err.response?.data?.error?.message || err.message}`);
      setTimeout(() => setActionError(null), 5000);
    },
  });

  // 5. Blacklist Mutation
  const blacklistMutation = useMutation({
    mutationFn: async ({ phone, reason }: { phone: string; reason: string }) => {
      const res = await api.post("/customers/blacklist", { phone, reason });
      return res.data;
    },
    onSuccess: () => {
      setActionMessage(`Customer added to Communal Blacklist.`);
      setSelectedOrderForRisk(null);
      setTimeout(() => setActionMessage(null), 4000);
      queryClient.invalidateQueries({ queryKey: ["orders"] });
    },
    onError: (err: any) => {
      setActionError(`Blacklist failed: ${err.response?.data?.error?.message || err.message}`);
      setTimeout(() => setActionError(null), 5000);
    },
  });

  // 6. Unlock COD Mutation (Advance Courier Charge Paid)
  const unlockCodMutation = useMutation({
    mutationFn: async ({ orderId, advancePaid, reason }: { orderId: string; advancePaid: number; reason?: string }) => {
      const res = await api.post(`/risk/orders/${orderId}/unlock-cod`, { advancePaid, reason });
      return res.data;
    },
    onSuccess: () => {
      setActionMessage(
        isEn
          ? "COD Lock removed successfully and advance courier fee recorded!"
          : "COD লক সফলভাবে খোলা হয়েছে এবং অগ্রিম কুরিয়ার চার্জ রেকর্ড করা হয়েছে!"
      );
      setTimeout(() => setActionMessage(null), 4000);
      queryClient.invalidateQueries({ queryKey: ["orders"] });
    },
    onError: (err: any) => {
      setActionError(
        err.response?.data?.error?.message ||
        (isEn ? "Failed to unlock COD" : "COD আনলক করতে সমস্যা হয়েছে")
      );
      setTimeout(() => setActionError(null), 5000);
    },
  });

  const orders = data?.items || [];
  const pagination = data?.pagination || { page: 1, limit: 20, total: 0, totalPages: 0 };

  // Real risk profile fetch for the modal (replaces heuristic scorecard guesses)
  const { data: riskProfile, isLoading: riskLoading, isError: riskError } = useQuery({
    queryKey: ["customer-risk", selectedOrderForRisk?.customerPhone],
    queryFn: async () => {
      const phone = selectedOrderForRisk?.customerPhone;
      if (!phone) return null;
      const res = await api.get(`/customers/risk/${encodeURIComponent(phone)}`);
      return res.data?.data;
    },
    enabled: !!selectedOrderForRisk?.customerPhone,
    staleTime: 30_000,
  });

  const totalCount = pagination.total;
  const highRiskCount = orders.filter((o: any) => (o.riskScore || 0) > 60).length;
  const pendingCount = orders.filter((o: any) => o.status === "PENDING").length;

  const handleSearchChange = (value: string) => {
    setSearchInput(value);
    setPage(1);
    const params = new URLSearchParams(searchParams.toString());
    if (value.trim()) params.set("search", value.trim());
    else params.delete("search");
    const qs = params.toString();
    router.replace(qs ? `/dashboard/orders?${qs}` : "/dashboard/orders", { scroll: false });
  };

  return (
    <div className="space-y-6 max-w-[1600px] mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">Order Management & Risk Engine</h1>
          <div className="flex items-center gap-2 text-xs text-slate-500 mt-1">
            <Clock className="w-3.5 h-3.5 text-emerald-500" />
            <span>
              Last sync: {new Date(dataUpdatedAt).toLocaleTimeString()} (Auto-polling 30s)
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsCreateModalOpen(true)}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-full shadow-md shadow-indigo-600/20 flex items-center gap-1.5 transition active:scale-95"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{isEn ? "New Sale / Order Entry" : "নতুন সেলস / অর্ডার এন্ট্রি"}</span>
          </button>
          <button
            onClick={() => refetch()}
            disabled={isFetching}
            className="px-3.5 py-2 bg-white border border-slate-200/80 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-full shadow-sm flex items-center gap-1.5 transition active:scale-95"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? "animate-spin text-indigo-600" : ""}`} />
            <span>{isEn ? "Refresh Feed" : "রিফ্রেশ করুন"}</span>
          </button>
        </div>
      </div>

      {/* Dual Metric Stat Pillows */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.02)] flex items-center justify-between">
          <div>
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              Total Orders (Filtered)
            </span>
            <div className="text-xl font-extrabold text-slate-900 mt-0.5">{totalCount}</div>
          </div>
          <div className="w-10 h-10 rounded-full bg-indigo-50 flex items-center justify-center text-indigo-600">
            <ShoppingBag className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.02)] flex items-center justify-between">
          <div>
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              High Risk (&gt; 60 Score)
            </span>
            <div className="text-xl font-extrabold text-rose-600 mt-0.5">{highRiskCount}</div>
          </div>
          <div className="w-10 h-10 rounded-full bg-rose-50 flex items-center justify-center text-rose-600">
            <ShieldAlert className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.02)] flex items-center justify-between">
          <div>
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              Pending Verification
            </span>
            <div className="text-xl font-extrabold text-amber-600 mt-0.5">{pendingCount}</div>
          </div>
          <div className="w-10 h-10 rounded-full bg-amber-50 flex items-center justify-center text-amber-600">
            <Clock className="w-5 h-5" />
          </div>
        </div>
      </div>

      {actionMessage && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-2xl text-xs font-semibold flex items-center gap-2 animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{actionMessage}</span>
        </div>
      )}

      {actionError && (
        <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-2xl text-xs font-semibold flex items-center gap-2 animate-in fade-in">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {/* Filter Bar */}
      <div className="bg-white p-3.5 rounded-2xl border border-slate-100 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2 flex-1 max-w-md">
          <div className="relative w-full">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-2.5" />
            <input
              type="search"
              placeholder="Search by Order #, Customer Phone or Name..."
              value={searchInput}
              onChange={(e) => handleSearchChange(e.target.value)}
              className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50/80 border border-slate-200/80 rounded-full focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:bg-white transition"
            />
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Filter className="w-3.5 h-3.5 text-slate-400" />
          <span className="text-xs font-semibold text-slate-500">Status:</span>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="text-xs font-medium bg-slate-50/80 border border-slate-200/80 rounded-full px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
          >
            <option value="ALL">All Statuses</option>
            <option value="PENDING">PENDING</option>
            <option value="CONFIRMED">CONFIRMED</option>
            <option value="DISPATCHED">DISPATCHED</option>
            <option value="DELIVERED">DELIVERED</option>
            <option value="RTO_RETURNED">RTO_RETURNED</option>
            <option value="CANCELLED">CANCELLED</option>
          </select>
        </div>
      </div>

      {/* Orders Table */}
      <div className="bg-white rounded-3xl border border-slate-100 shadow-[0_4px_25px_rgba(0,0,0,0.03)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50/60 border-b border-slate-100 text-slate-400 font-semibold uppercase tracking-wider text-[11px]">
                <th className="py-3.5 px-5">Order #</th>
                <th className="py-3.5 px-4">Customer</th>
                <th className="py-3.5 px-4">Channel</th>
                <th className="py-3.5 px-4">Total (BDT)</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4">Risk Tier</th>
                <th className="py-3.5 px-5 text-right">Verification & Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100/80">
              {isLoading ? (
                <tr>
                  <td colSpan={7}>
                    <LoadingState label="Loading orders..." />
                  </td>
                </tr>
              ) : isError ? (
                <tr>
                  <td colSpan={7}>
                    <ErrorState
                      message={(error as any)?.response?.data?.error?.message || (error as any)?.message || "Failed to load orders"}
                      onRetry={() => refetch()}
                    />
                  </td>
                </tr>
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan={7}>
                    <EmptyState
                      title="No orders found"
                      subtitle={debouncedSearch ? `No results for "${debouncedSearch}".` : "Try clearing the status filter or search."}
                    />
                  </td>
                </tr>
              ) : (
                orders.map((order: any) => {
                  const risk = order.riskScore || 0;
                  const isHighRisk = risk > 60;
                  const isMedRisk = risk > 30 && risk <= 60;

                  // Origin Channel styling
                  const channel = order.channel?.toUpperCase() || "WEB";
                  let channelClass = "bg-slate-100 text-slate-600 border-slate-200";
                  if (channel.includes("MESSENGER") || channel.includes("FACEBOOK")) {
                    channelClass = "bg-blue-50 text-blue-700 border-blue-200";
                  } else if (channel.includes("WHATSAPP")) {
                    channelClass = "bg-emerald-50 text-emerald-700 border-emerald-200";
                  } else if (channel.includes("POS")) {
                    channelClass = "bg-indigo-50 text-indigo-700 border-indigo-200";
                  }

                  return (
                    <tr key={order.id} className="hover:bg-slate-50/70 transition">
                      <td className="py-3.5 px-5 font-mono font-semibold text-slate-900">
                        {order.orderNumber}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-800">{order.customerName}</div>
                        <div className="text-[11px] text-slate-400 font-mono">{order.customerPhone}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${channelClass}`}>
                          {order.channel}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-900">
                          ৳{(order.subtotal + (order.deliveryFee || 0)).toLocaleString()}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          COD: ৳{order.codAmount?.toLocaleString()}
                        </div>
                        {Boolean(order.isCodLocked || order.IsCodLocked) && (
                          <div className="mt-1 flex flex-col gap-0.5">
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-50 text-amber-800 border border-amber-300 w-fit">
                              <AlertTriangle className="w-2.5 h-2.5 text-amber-600 shrink-0" />
                              <span>COD Lock: Advance ৳{order.advanceCourierChargeRequired || order.AdvanceCourierChargeRequired || 0}</span>
                            </span>
                            {order.advancePaymentStatus === "PAID" ? (
                              <span className="text-[9px] text-emerald-600 font-bold">Advance Paid</span>
                            ) : (
                              <button
                                onClick={() => {
                                  const adv = Number(order.advanceCourierChargeRequired || order.AdvanceCourierChargeRequired || 130);
                                  const confirmMsg = isEn
                                    ? `Confirm ৳${adv} advance courier charge received for Order #${order.orderNumber} to unlock COD?`
                                    : `অর্ডার #${order.orderNumber}-এর জন্য ৳${adv} অগ্রিম চার্জ জমা হয়েছে নিশ্চিত করবেন?`;
                                  if (confirm(confirmMsg)) {
                                    unlockCodMutation.mutate({ orderId: order.id, advancePaid: adv, reason: "Manual CSR verification" });
                                  }
                                }}
                                disabled={unlockCodMutation.isPending}
                                className="text-[9px] text-left font-bold text-indigo-600 hover:text-indigo-800 underline cursor-pointer"
                              >
                                {isEn ? "🔓 Unlock COD" : "🔓 COD আনলক করুন"}
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <select
                          value={order.status}
                          onChange={(e) =>
                            statusMutation.mutate({ orderId: order.id, status: e.target.value })
                          }
                          className="text-[11px] font-bold rounded-full px-2.5 py-1 border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                        >
                          <option value="PENDING">PENDING</option>
                          <option value="CONFIRMED">CONFIRMED</option>
                          <option value="PROCESSING">PROCESSING</option>
                          <option value="DISPATCHED">DISPATCHED</option>
                          <option value="DELIVERED">DELIVERED</option>
                          <option value="RTO_RETURNED">RTO_RETURNED</option>
                          <option value="CANCELLED">CANCELLED</option>
                        </select>
                      </td>
                      <td className="py-3.5 px-4">
                        <button
                          onClick={() => setSelectedOrderForRisk(order)}
                          title="Click to view full Risk Profile & Fraud History"
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold cursor-pointer transition hover:opacity-85 ${isHighRisk
                            ? "bg-rose-50 text-rose-700 border border-rose-200/60"
                            : isMedRisk
                              ? "bg-amber-50 text-amber-700 border border-amber-200/60"
                              : "bg-emerald-50 text-emerald-700 border border-emerald-200/60"
                            }`}
                        >
                          {risk > 30 ? (
                            <AlertCircle className="w-3 h-3 shrink-0" />
                          ) : (
                            <ShieldCheck className="w-3 h-3 shrink-0" />
                          )}
                          <span>Score: {risk}</span>
                        </button>
                      </td>
                      <td className="py-3.5 px-5 text-right space-x-1.5">
                        {order.status === "PENDING" && (
                          <>
                            {/* OTP Dispatch & Verify Action */}
                            <button
                              onClick={() => {
                                setSelectedOrderForOtp(order);
                                setOtpCode("");
                                setOtpError(null);
                              }}
                              title="Dispatch & Verify OTP"
                              className="px-2.5 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-full font-bold text-[10px] transition active:scale-95 inline-flex items-center gap-1 border border-indigo-200/60"
                            >
                              <Send className="w-3 h-3" />
                              <span>OTP</span>
                            </button>

                            {/* CSR Call Logging Action */}
                            <button
                              onClick={() => {
                                setSelectedOrderForCall(order);
                                setCallOutcome("CONFIRMED_BY_CUSTOMER");
                                setCallNotes("Customer verified delivery address and order details.");
                              }}
                              title="Log CSR Phone Call Verification"
                              className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded-full font-bold text-[10px] transition active:scale-95 inline-flex items-center gap-1 border border-emerald-200/60"
                            >
                              <PhoneCall className="w-3 h-3" />
                              <span>Call</span>
                            </button>
                          </>
                        )}

                        {/* Thermal Shipping Label Generator */}
                        <button
                          onClick={async () => {
                            try {
                              const res = await api.get(`/logistics/labels/${order.id}`, { responseType: "blob" });
                              const blob = new Blob([res.data], { type: "application/pdf" });
                              const url = window.URL.createObjectURL(blob);
                              window.open(url, "_blank");
                            } catch {
                              setActionError("Failed to generate thermal label for order.");
                              setTimeout(() => setActionError(null), 3000);
                            }
                          }}
                          title="Print 4x6 Thermal Shipping Label & Barcode"
                          className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-full font-bold text-[10px] transition active:scale-95 inline-flex items-center gap-1 border border-slate-200"
                        >
                          <Printer className="w-3 h-3 text-slate-500" />
                          <span>Thermal Label</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <div className="px-5 py-3 border-t border-slate-100 bg-slate-50/40">
          <Pagination
            pagination={pagination}
            onPageChange={(p) => setPage(p)}
          />
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 1. OTP DISPATCH & VERIFICATION MODAL                                       */}
      {/* ========================================================================= */}
      {selectedOrderForOtp && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-indigo-600" />
                  <span>OTP Verification Gate</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Order: <span className="font-mono font-bold text-slate-700">{selectedOrderForOtp.orderNumber}</span>
                </p>
              </div>
              <button
                onClick={() => setSelectedOrderForOtp(null)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Customer Details */}
            <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100 text-xs space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-500">Recipient:</span>
                <span className="font-bold text-slate-800">{selectedOrderForOtp.customerName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Phone:</span>
                <span className="font-mono font-bold text-indigo-600">{selectedOrderForOtp.customerPhone}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">COD Total:</span>
                <span className="font-extrabold text-slate-900">৳{selectedOrderForOtp.codAmount?.toLocaleString()} BDT</span>
              </div>
            </div>

            {/* Error Notification */}
            {otpError && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
                <span>{otpError}</span>
              </div>
            )}

            {/* Step 1: Dispatch Trigger */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-700 block">1. Dispatch Automated Code</label>
              <div className="flex items-center gap-2">
                <select
                  value={otpMethod}
                  onChange={(e) => setOtpMethod(e.target.value as any)}
                  className="flex-1 px-3 py-2 text-xs border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                >
                  <option value="WHATSAPP_TEXT">WhatsApp Text OTP</option>
                  <option value="IVR_CALL">Automated Voice IVR Call</option>
                </select>
                <button
                  onClick={() =>
                    otpDispatchMutation.mutate({
                      orderId: selectedOrderForOtp.id,
                      method: otpMethod,
                    })
                  }
                  disabled={otpDispatchMutation.isPending}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shrink-0 shadow-sm"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{otpDispatchMutation.isPending ? "Sending..." : "Send OTP"}</span>
                </button>
              </div>
            </div>

            {/* Step 2: Code Input & Verification */}
            <div className="space-y-2 pt-2 border-t border-slate-100">
              <label className="text-xs font-bold text-slate-700 block">2. Enter 6-Digit Verification Token</label>
              <input
                type="text"
                maxLength={6}
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/[^0-9]/g, ""))}
                placeholder="• • • • • •"
                className="w-full text-center tracking-[0.5em] font-mono text-xl font-bold py-2.5 px-4 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 transition"
              />
              <p className="text-[10px] text-slate-400 text-center">
                Ask customer for 6-digit code received via WhatsApp or voice phone prompt.
              </p>
            </div>

            <div className="pt-2 flex justify-end gap-2">
              <button
                onClick={() => setSelectedOrderForOtp(null)}
                className="px-4 py-2 rounded-full border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-100 transition"
              >
                Cancel
              </button>
              <button
                onClick={() =>
                  otpVerifyMutation.mutate({
                    orderId: selectedOrderForOtp.id,
                    otpCode,
                  })
                }
                disabled={otpVerifyMutation.isPending || otpCode.length !== 6}
                className="px-5 py-2 rounded-full bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-xs font-bold shadow-md shadow-emerald-500/20 transition flex items-center gap-1.5"
              >
                <Check className="w-3.5 h-3.5" />
                <span>{otpVerifyMutation.isPending ? "Verifying..." : "Verify & Confirm Order"}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 2. CSR MANUAL CALL VERIFICATION MODAL                                      */}
      {/* ========================================================================= */}
      {selectedOrderForCall && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <PhoneCall className="w-5 h-5 text-emerald-600" />
                  <span>Manual CSR Call Verification</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Order: <span className="font-mono font-bold text-slate-700">{selectedOrderForCall.orderNumber}</span>
                </p>
              </div>
              <button
                onClick={() => setSelectedOrderForCall(null)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Quick Dial Card */}
            <div className="p-3 bg-emerald-50/70 border border-emerald-200/60 rounded-2xl flex items-center justify-between">
              <div>
                <div className="text-xs font-bold text-slate-800">{selectedOrderForCall.customerName}</div>
                <div className="text-xs font-mono font-bold text-emerald-700">{selectedOrderForCall.customerPhone}</div>
              </div>
              <a
                href={`tel:${selectedOrderForCall.customerPhone}`}
                className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-full text-xs font-bold flex items-center gap-1.5 shadow-sm transition"
              >
                <Phone className="w-3.5 h-3.5" />
                <span>Dial Now</span>
              </a>
            </div>

            {/* Outcome Selection */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 block">Call Outcome</label>
              <select
                value={callOutcome}
                onChange={(e) => setCallOutcome(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30 font-semibold"
              >
                <option value="CONFIRMED_BY_CUSTOMER">CONFIRMED_BY_CUSTOMER (Address & Total Approved)</option>
                <option value="CUSTOMER_UNREACHABLE">CUSTOMER_UNREACHABLE (Ringing / Switched Off)</option>
                <option value="CUSTOMER_CANCELLED">CUSTOMER_CANCELLED (Customer requested cancellation)</option>
                <option value="NUMBER_INVALID">NUMBER_INVALID (Wrong or Disconnected Phone)</option>
              </select>
            </div>

            {/* Notes */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 block">CSR Verification Notes</label>
              <textarea
                rows={3}
                value={callNotes}
                onChange={(e) => setCallNotes(e.target.value)}
                placeholder="Log delivery notes or specific instructions..."
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              />
            </div>

            <div className="pt-2 flex justify-end gap-2">
              <button
                onClick={() => setSelectedOrderForCall(null)}
                className="px-4 py-2 rounded-full border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-100 transition"
              >
                Cancel
              </button>
              <button
                onClick={() =>
                  callMutation.mutate({
                    orderId: selectedOrderForCall.id,
                    outcome: callOutcome,
                    notes: callNotes,
                  })
                }
                disabled={callMutation.isPending}
                className="px-5 py-2 rounded-full bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold shadow-md shadow-emerald-500/20 transition flex items-center gap-1.5"
              >
                <Check className="w-3.5 h-3.5" />
                <span>{callMutation.isPending ? "Saving..." : "Save Call Record"}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 3. CUSTOMER RISK PROFILE & BLACKLIST MODAL                                */}
      {/* ========================================================================= */}
      {selectedOrderForRisk && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <ShieldAlert className="w-5 h-5 text-rose-600" />
                  <span>Fraud & RTO Risk Scorecard</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5 font-mono">{selectedOrderForRisk.customerPhone}</p>
              </div>
              <button
                onClick={() => setSelectedOrderForRisk(null)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Score Visual Meter */}
            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 text-center space-y-2">
              <div className="text-xs uppercase font-extrabold text-slate-400 tracking-wider">
                Computed Fraud Risk Score
              </div>
              <div
                className={`text-4xl font-black ${selectedOrderForRisk.riskScore > 60
                  ? "text-rose-600"
                  : selectedOrderForRisk.riskScore > 30
                    ? "text-amber-600"
                    : "text-emerald-600"
                  }`}
              >
                {selectedOrderForRisk.riskScore || 0}
                <span className="text-xs font-semibold text-slate-400 font-sans"> / 100</span>
              </div>
              <div className="w-full bg-slate-200 h-2.5 rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all ${selectedOrderForRisk.riskScore > 60
                    ? "bg-rose-500"
                    : selectedOrderForRisk.riskScore > 30
                      ? "bg-amber-500"
                      : "bg-emerald-500"
                    }`}
                  style={{ width: `${Math.min(100, Math.max(5, selectedOrderForRisk.riskScore || 0))}%` }}
                />
              </div>
            </div>

            {/* Live Risk Profile */}
            <div className="space-y-2 text-xs">
              <div className="font-bold text-slate-800">Risk Assessment (Live):</div>
              {riskLoading ? (
                <div className="p-3 text-center text-[11px] text-slate-400 bg-slate-50 rounded-xl border border-slate-100">
                  <div className="w-4 h-4 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto mb-1.5" />
                  Loading customer risk profile...
                </div>
              ) : riskError ? (
                <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-800">
                  Could not load live risk profile. Showing order-attached score only.
                </div>
              ) : (
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Computed Score:</span>
                    <span className="font-bold text-slate-800">{riskProfile?.riskScore ?? selectedOrderForRisk.riskScore ?? 0} / 100 ({riskProfile?.riskTier ?? "—"})</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Total Orders:</span>
                    <span className="font-bold text-slate-700">{riskProfile?.totalOrders ?? "—"}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Successful Deliveries:</span>
                    <span className="font-bold text-emerald-700">{riskProfile?.successfulDeliveries ?? "—"}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Cancelled Orders:</span>
                    <span className="font-bold text-slate-700">{riskProfile?.cancelledOrders ?? "—"}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">RTO Count:</span>
                    <span className="font-bold text-rose-600">{riskProfile?.rtoCount ?? "—"}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Recommended Action:</span>
                    <span className="font-extrabold text-rose-600">
                      {riskProfile?.recommendedAction ?? (selectedOrderForRisk.riskScore > 50 ? "REQUIRE_OTP_VERIFICATION" : "ALLOW_AUTO_DISPATCH")}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Blacklisted:</span>
                    <span className={`font-bold ${riskProfile?.isBlacklisted ? "text-rose-600" : "text-emerald-700"}`}>
                      {riskProfile?.isBlacklisted ? "YES — Communal Blacklist" : "No"}
                    </span>
                  </div>
                </div>
              )}

              {/* Conditional COD Lock Banner in Modal */}
              {Boolean(selectedOrderForRisk.isCodLocked || selectedOrderForRisk.IsCodLocked) && (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl space-y-2 mt-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-amber-900 flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4 text-amber-600" />
                      COD is Locked (Fake Order Protection)
                    </span>
                    <span className="font-mono font-black text-amber-900 text-xs">
                      Advance: ৳{selectedOrderForRisk.advanceCourierChargeRequired || selectedOrderForRisk.AdvanceCourierChargeRequired || 0}
                    </span>
                  </div>
                  <p className="text-[11px] text-amber-700">
                    Reason: {selectedOrderForRisk.codLockReason || selectedOrderForRisk.CodLockReason || "Suspicious buyer history / High risk score"}
                  </p>
                  <button
                    onClick={() => {
                      const advance = Number(selectedOrderForRisk.advanceCourierChargeRequired || selectedOrderForRisk.AdvanceCourierChargeRequired || 130);
                      unlockCodMutation.mutate({
                        orderId: selectedOrderForRisk.id,
                        advancePaid: advance,
                        reason: "Manual unlock from Risk Scorecard",
                      });
                      setSelectedOrderForRisk(null);
                    }}
                    disabled={unlockCodMutation.isPending}
                    className="w-full py-2 px-3 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 shadow-sm"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Confirm Advance & Unlock COD</span>
                  </button>
                </div>
              )}
            </div>

            {/* Blacklist Form */}
            <div className="pt-2 border-t border-slate-100 space-y-2">
              <label className="text-xs font-bold text-rose-700 flex items-center gap-1.5">
                <UserX className="w-3.5 h-3.5 text-rose-600" />
                <span>Add to Communal Blacklist</span>
              </label>
              <input
                type="text"
                value={blacklistReason}
                onChange={(e) => setBlacklistReason(e.target.value)}
                placeholder="Reason for blacklisting..."
                className="w-full px-3 py-2 text-xs border border-rose-200 rounded-xl bg-rose-50/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-500/30"
              />
              <div className="flex justify-end gap-2 pt-1">
                <button
                  onClick={() => setSelectedOrderForRisk(null)}
                  className="px-3.5 py-1.5 rounded-full border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-100 transition"
                >
                  Close
                </button>
                <button
                  onClick={() =>
                    blacklistMutation.mutate({
                      phone: selectedOrderForRisk.customerPhone,
                      reason: blacklistReason,
                    })
                  }
                  disabled={blacklistMutation.isPending}
                  className="px-4 py-1.5 rounded-full bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-bold shadow-sm transition flex items-center gap-1.5"
                >
                  <UserX className="w-3 h-3" />
                  <span>{blacklistMutation.isPending ? "Blacklisting..." : "Blacklist Customer"}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 4. MANUAL ORDER & SALES ENTRY MODAL                                       */}
      {/* ========================================================================= */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 shadow-2xl border border-slate-100 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <ShoppingBag className="w-5 h-5 text-indigo-600" />
                  <span>{isEn ? "Direct Order & Sales Entry" : "নতুন সেলস / অর্ডার এন্ট্রি (Direct Order Entry)"}</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {isEn
                    ? "Record manual phone orders, showroom sales or special customer orders"
                    : "ম্যানুয়াল ফোন কল, শোরুম অথবা স্পেশাল কাস্টমার সেলস রেকর্ড করুন"}
                </p>
              </div>
              <button
                onClick={() => setIsCreateModalOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!createVariantId) {
                  setActionError(
                    isEn
                      ? "Please select a product variant"
                      : "অনুগ্রহ করে একটি প্রোডাক্ট ভ্যারিয়েন্ট সিলেক্ট করুন"
                  );
                  setTimeout(() => setActionError(null), 3000);
                  return;
                }
                createOrderMutation.mutate({
                  customerName: createCustomerName,
                  customerPhone: createCustomerPhone,
                  customerAddress: createCustomerAddress,
                  district: createDistrict,
                  thana: createThana,
                  channel: createChannel,
                  advancePaid: Number(createAdvancePaid) || 0,
                  items: [
                    {
                      variantId: createVariantId,
                      quantity: Number(createQuantity) || 1,
                    },
                  ],
                });
              }}
              className="space-y-4 text-xs"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">
                    {isEn ? "Customer Name *" : "কাস্টমারের নাম *"}
                  </label>
                  <input
                    type="text"
                    required
                    value={createCustomerName}
                    onChange={(e) => setCreateCustomerName(e.target.value)}
                    placeholder={isEn ? "e.g. Tanvir Ahmed" : "যেমন: তানভীর আহমেদ"}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">
                    {isEn ? "Mobile Phone (11 digits) *" : "মোবাইল নম্বর (11 digits) *"}
                  </label>
                  <input
                    type="text"
                    required
                    value={createCustomerPhone}
                    onChange={(e) => setCreateCustomerPhone(e.target.value)}
                    placeholder="01XXXXXXXXX"
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700">
                  {isEn ? "Full Shipping Address *" : "পূর্ণ ঠিকানা *"}
                </label>
                <textarea
                  rows={2}
                  required
                  value={createCustomerAddress}
                  onChange={(e) => setCreateCustomerAddress(e.target.value)}
                  placeholder={isEn ? "House #, Road #, Area..." : "বাড়ি নং, রোড নং, এলাকা..."}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">
                    {isEn ? "District *" : "জেলা (District) *"}
                  </label>
                  <input
                    type="text"
                    required
                    value={createDistrict}
                    onChange={(e) => setCreateDistrict(e.target.value)}
                    placeholder="Dhaka"
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">
                    {isEn ? "Thana / Upazila *" : "থানা / উপজেলা (Thana) *"}
                  </label>
                  <input
                    type="text"
                    required
                    value={createThana}
                    onChange={(e) => setCreateThana(e.target.value)}
                    placeholder="Mirpur"
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">
                    {isEn ? "Sales Channel" : "সেলস চ্যানেল"}
                  </label>
                  <select
                    value={createChannel}
                    onChange={(e) => setCreateChannel(e.target.value as any)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  >
                    <option value="MANUAL">MANUAL (Phone Call / CSR)</option>
                    <option value="POS_OFFLINE">POS (Showroom / Outlet)</option>
                    <option value="FACEBOOK_CHAT">Facebook Messenger</option>
                    <option value="WHATSAPP">WhatsApp</option>
                    <option value="WEB">Website</option>
                  </select>
                </div>
              </div>

              <div className="p-3 bg-slate-50 border border-slate-200/80 rounded-2xl space-y-3">
                <div className="font-bold text-slate-800 flex items-center justify-between">
                  <span>{isEn ? "Product & Quantity Selection" : "প্রোডাক্ট ও কোয়ান্টিটি নির্বাচন"}</span>
                  <span className="text-[10px] text-indigo-600 font-semibold">
                    {isEn ? "Live Stock Verified" : "লাইভ স্টক যাচাইকৃত"}
                  </span>
                </div>

                <div className="space-y-2">
                  <label className="text-slate-600 font-medium">
                    {isEn ? "Product Variant *" : "প্রোডাক্ট ভ্যারিয়েন্ট *"}
                  </label>
                  <select
                    required
                    value={createVariantId}
                    onChange={(e) => setCreateVariantId(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 text-xs"
                  >
                    <option value="">{isEn ? "-- Select Product Variant --" : "-- প্রোডাক্ট সিলেক্ট করুন --"}</option>
                    {(variantsData || []).map((v: any) => (
                      <option key={v.id} value={v.id}>
                        {v.productTitle} — {v.sku} ({v.size ? `Size: ${v.size}` : ""} {v.color ? `Color: ${v.color}` : ""}) | ৳{v.price} [{isEn ? "Stock:" : "স্টক:"} {v.stockQuantity}]
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="font-medium text-slate-600">
                      {isEn ? "Quantity" : "কোয়ান্টিটি"}
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={createQuantity}
                      onChange={(e) => setCreateQuantity(Number(e.target.value))}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-medium text-slate-600">
                      {isEn ? "Advance Paid (৳)" : "অগ্রিম পেমেন্ট (Advance Paid)"}
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={createAdvancePaid}
                      onChange={(e) => setCreateAdvancePaid(Number(e.target.value))}
                      placeholder="৳ 0"
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="px-4 py-2 rounded-full border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-100 transition"
                >
                  {isEn ? "Cancel" : "বাতিল"}
                </button>
                <button
                  type="submit"
                  disabled={createOrderMutation.isPending}
                  className="px-5 py-2 rounded-full bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold shadow-md shadow-indigo-500/20 transition flex items-center gap-1.5"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>
                    {createOrderMutation.isPending
                      ? (isEn ? "Creating Order..." : "অর্ডার তৈরি হচ্ছে...")
                      : (isEn ? "Confirm Order" : "অর্ডার কনফার্ম করুন")}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function OrdersPage() {
  return (
    <Suspense fallback={<div className="py-12 text-center text-xs text-slate-400">Loading orders view...</div>}>
      <OrdersPageInner />
    </Suspense>
  );
}
