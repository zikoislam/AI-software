"use client";

import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useLanguage } from "@/lib/language-context";
import {
  Wallet,
  Truck,
  Users,
  Search,
  Filter,
  CheckCircle2,
  AlertCircle,
  Plus,
  Send,
  CreditCard,
  Building2,
  DollarSign,
  Calendar,
  Check,
  X,
  Clock,
  Phone,
  MessageSquare,
  ArrowRight,
  RefreshCw,
} from "lucide-react";

export default function DueManagerPage() {
  const queryClient = useQueryClient();
  const { language } = useLanguage();
  const isEn = language === "en";

  const [activeTab, setActiveTab] = useState<"COURIER_RECEIVABLES" | "CUSTOMER_DUES">("COURIER_RECEIVABLES");

  // Filter & Search states
  const [customerSearch, setCustomerSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Modal states
  const [selectedConsignments, setSelectedConsignments] = useState<string[]>([]);
  const [isSettleModalOpen, setIsSettleModalOpen] = useState(false);
  const [settleCourierName, setSettleCourierName] = useState<"STEADFAST" | "PATHAO" | "REDX">("STEADFAST");
  const [settleMethod, setSettleMethod] = useState<"BANK" | "BKASH" | "NAGAD" | "CASH">("BANK");
  const [settleBatchRef, setSettleBatchRef] = useState("");
  const [settleBankRef, setSettleBankRef] = useState("");
  const [settleNotes, setSettleNotes] = useState("");

  // Customer Due Modals
  const [isCreateDueModalOpen, setIsCreateDueModalOpen] = useState(false);
  const [createName, setCreateName] = useState("");
  const [createPhone, setCreatePhone] = useState("");
  const [createTotalBill, setCreateTotalBill] = useState<number | "">("");
  const [createPaidAmount, setCreatePaidAmount] = useState<number | "">("");
  const [createNotes, setCreateNotes] = useState("");

  const [selectedDueForPayment, setSelectedDueForPayment] = useState<any | null>(null);
  const [paymentAmount, setPaymentAmount] = useState<number | "">("");
  const [paymentMethod, setPaymentMethod] = useState<"BKASH" | "NAGAD" | "BANK" | "CASH" | "OTHER">("BKASH");
  const [paymentTrxId, setPaymentTrxId] = useState("");
  const [paymentNotes, setPaymentNotes] = useState("");

  // 1. Fetch Courier Receivables
  const {
    data: courierData,
    isLoading: courierLoading,
    refetch: refetchCourier,
  } = useQuery({
    queryKey: ["courier-receivables"],
    queryFn: async () => {
      const res = await api.get("/due/courier-receivables");
      return res.data?.data;
    },
    refetchInterval: 30_000,
  });

  // 2. Fetch Customer Dues
  const {
    data: customerData,
    isLoading: customerLoading,
    refetch: refetchCustomer,
  } = useQuery({
    queryKey: ["customer-dues", statusFilter, customerSearch],
    queryFn: async () => {
      const params: any = {};
      if (statusFilter !== "ALL") params.status = statusFilter;
      if (customerSearch.trim()) params.search = customerSearch.trim();
      const res = await api.get("/due/customer-dues", { params });
      return res.data?.data;
    },
    refetchInterval: 30_000,
  });

  // Courier Settlement Mutation
  const settleMutation = useMutation({
    mutationFn: async (payload: any) => {
      const res = await api.post("/due/courier-receivables/settle", payload);
      return res.data;
    },
    onSuccess: () => {
      setActionMessage(
        isEn
          ? "Courier settlement completed successfully!"
          : "কুরিয়ার সেটেলমেন্ট সফলভাবে সম্পন্ন হয়েছে!"
      );
      setTimeout(() => setActionMessage(null), 4000);
      setIsSettleModalOpen(false);
      setSelectedConsignments([]);
      setSettleBatchRef("");
      setSettleBankRef("");
      queryClient.invalidateQueries({ queryKey: ["courier-receivables"] });
    },
    onError: (err: any) => {
      setActionError(
        err.response?.data?.error?.message ||
          (isEn ? "Failed to complete courier settlement" : "সেটেলমেন্ট সম্পন্ন করতে সমস্যা হয়েছে")
      );
      setTimeout(() => setActionError(null), 4000);
    },
  });

  // Create Due Mutation
  const createDueMutation = useMutation({
    mutationFn: async (payload: any) => {
      const res = await api.post("/due/customer-dues", payload);
      return res.data;
    },
    onSuccess: () => {
      setActionMessage(
        isEn
          ? "New customer due entry created successfully!"
          : "নতুন কাস্টমার বকেয়া এন্ট্রি সফলভাবে যুক্ত হয়েছে!"
      );
      setTimeout(() => setActionMessage(null), 4000);
      setIsCreateDueModalOpen(false);
      setCreateName("");
      setCreatePhone("");
      setCreateTotalBill("");
      setCreatePaidAmount("");
      setCreateNotes("");
      queryClient.invalidateQueries({ queryKey: ["customer-dues"] });
    },
    onError: (err: any) => {
      setActionError(
        err.response?.data?.error?.message ||
          (isEn ? "Failed to create due entry" : "বকেয়া এন্ট্রি তৈরি করতে সমস্যা হয়েছে")
      );
      setTimeout(() => setActionError(null), 4000);
    },
  });

  // Record Payment Mutation
  const recordPaymentMutation = useMutation({
    mutationFn: async ({ dueId, payload }: { dueId: string; payload: any }) => {
      const res = await api.post(`/due/customer-dues/${dueId}/payments`, payload);
      return res.data;
    },
    onSuccess: () => {
      setActionMessage(
        isEn
          ? "Customer due payment recorded successfully!"
          : "বকেয়া পরিশোধের টাকা সফলভাবে যুক্ত হয়েছে!"
      );
      setTimeout(() => setActionMessage(null), 4000);
      setSelectedDueForPayment(null);
      setPaymentAmount("");
      setPaymentTrxId("");
      setPaymentNotes("");
      queryClient.invalidateQueries({ queryKey: ["customer-dues"] });
    },
    onError: (err: any) => {
      setActionError(
        err.response?.data?.error?.message ||
          (isEn ? "Failed to record payment" : "পেমেন্ট রেকর্ড করতে সমস্যা হয়েছে")
      );
      setTimeout(() => setActionError(null), 4000);
    },
  });

  // Send Due Reminder Mutation
  const sendReminderMutation = useMutation({
    mutationFn: async ({ dueId, channel }: { dueId: string; channel: "WHATSAPP" | "SMS" }) => {
      const res = await api.post(`/due/customer-dues/${dueId}/remind`, { channel });
      return res.data;
    },
    onSuccess: () => {
      setActionMessage(
        isEn
          ? "WhatsApp payment reminder sent to customer successfully!"
          : "কাস্টমারের হোয়াটসঅ্যাপে বকেয়া পরিশোধের তাগিদ মেসেজ পাঠানো হয়েছে!"
      );
      setTimeout(() => setActionMessage(null), 4000);
      queryClient.invalidateQueries({ queryKey: ["customer-dues"] });
    },
    onError: (err: any) => {
      setActionError(
        err.response?.data?.error?.message ||
          (isEn ? "Failed to send reminder" : "রিমাইন্ডার পাঠাতে সমস্যা হয়েছে")
      );
      setTimeout(() => setActionError(null), 4000);
    },
  });

  const courierReceivables = courierData || {
    totalReceivable: 0,
    totalConsignments: 0,
    courierBreakdown: [],
    pendingConsignments: [],
  };

  const customerDues = customerData || {
    kpi: {
      totalDueAmount: 0,
      totalCollectedAmount: 0,
      activeDueCount: 0,
      settledDueCount: 0,
    },
    dues: [],
  };

  // Toggle consignment selection for settlement
  const toggleConsignment = (id: string) => {
    setSelectedConsignments((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const selectAllPendingConsignments = () => {
    if (selectedConsignments.length === courierReceivables.pendingConsignments.length) {
      setSelectedConsignments([]);
    } else {
      setSelectedConsignments(courierReceivables.pendingConsignments.map((c: any) => c.consignmentRowId));
    }
  };

  const selectedPayoutSum = courierReceivables.pendingConsignments
    .filter((c: any) => selectedConsignments.includes(c.consignmentRowId))
    .reduce((sum: number, c: any) => sum + (c.expectedPayout || 0), 0);

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header & Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-gradient-to-tr from-emerald-600 to-teal-600 text-white rounded-xl shadow-md shadow-emerald-500/20">
              <Wallet className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900 tracking-tight">
                {isEn ? "Due Manager & Courier Receivables" : "Due Manager (বকেয়া ও কুরিয়ার পাওনা খাতা)"}
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                {isEn
                  ? "Delivered COD payout reconciliation & customer credit ledger"
                  : "কুরিয়ারে ডেলিভার্ড হওয়া অবিক্রীত টাকার হিসাব ও কাস্টমারের বকেয়া খাতা"}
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
      </div>

      {/* Tabs Switcher */}
      <div className="flex items-center border-b border-slate-200 gap-6">
        <button
          onClick={() => setActiveTab("COURIER_RECEIVABLES")}
          className={`pb-3 text-sm font-bold transition flex items-center gap-2 border-b-2 -mb-px ${
            activeTab === "COURIER_RECEIVABLES"
              ? "border-emerald-600 text-emerald-700"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <Truck className="w-4 h-4" />
          <span>{isEn ? "🚚 Courier Receivables" : "🚚 কুরিয়ারের কাছে পাওনা (Courier Receivables)"}</span>
          {courierReceivables.totalReceivable > 0 && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
              ৳{courierReceivables.totalReceivable.toLocaleString()}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab("CUSTOMER_DUES")}
          className={`pb-3 text-sm font-bold transition flex items-center gap-2 border-b-2 -mb-px ${
            activeTab === "CUSTOMER_DUES"
              ? "border-emerald-600 text-emerald-700"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <Users className="w-4 h-4" />
          <span>{isEn ? "👥 Customer Due Ledger" : "👥 কাস্টমার বকেয়া খাতা (Customer Due Ledger)"}</span>
          {customerDues.kpi.totalDueAmount > 0 && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800">
              ৳{customerDues.kpi.totalDueAmount.toLocaleString()}
            </span>
          )}
        </button>
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: COURIER RECEIVABLES (কুরিয়ারের কাছে পাওনা টাকা)                     */}
      {/* ========================================================================= */}
      {activeTab === "COURIER_RECEIVABLES" && (
        <div className="space-y-6">
          {/* Top KPI Cards for Couriers */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Total Receivable */}
            <div className="bg-white rounded-3xl p-5 border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.02)] flex items-center justify-between">
              <div>
                <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                  {isEn ? "Total Courier Receivable" : "মোট কুরিয়ার পাওনা (Total Receivable)"}
                </span>
                <div className="text-2xl font-black text-slate-900 mt-1">
                  ৳{courierReceivables.totalReceivable.toLocaleString()}
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  {isEn
                    ? `${courierReceivables.totalConsignments} Delivered Parcels`
                    : `${courierReceivables.totalConsignments} টি ডেলিভার্ড পার্সেল`}
                </div>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 flex items-center justify-center text-emerald-600 shrink-0 shadow-inner">
                <DollarSign className="w-6 h-6" />
              </div>
            </div>

            {/* Courier Breakdown Cards */}
            {["STEADFAST", "PATHAO", "REDX"].map((partner) => {
              const info = courierReceivables.courierBreakdown.find((b: any) => b.courierName === partner) || {
                receivableAmount: 0,
                consignmentsCount: 0,
              };
              let bg = "bg-blue-50 text-blue-600";
              if (partner === "PATHAO") bg = "bg-rose-50 text-rose-600";
              if (partner === "REDX") bg = "bg-amber-50 text-amber-600";

              return (
                <div key={partner} className="bg-white rounded-3xl p-5 border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.02)] flex items-center justify-between">
                  <div>
                    <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                      {partner}
                    </span>
                    <div className="text-2xl font-black text-slate-900 mt-1">
                      ৳{info.receivableAmount.toLocaleString()}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      {isEn ? `${info.consignmentsCount} Parcels Pending` : `${info.consignmentsCount} টি পার্সেল পেন্ডিং`}
                    </div>
                  </div>
                  <div className={`w-12 h-12 rounded-2xl ${bg} flex items-center justify-center font-black text-sm shrink-0 shadow-inner`}>
                    {partner.slice(0, 2)}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Pending Consignments Table & Action Bar */}
          <div className="bg-white rounded-3xl border border-slate-100 shadow-[0_4px_25px_rgba(0,0,0,0.03)] overflow-hidden">
            <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="text-xs font-bold text-slate-900">
                  {isEn ? "Delivered Parcels (Pending Settlement)" : "ডেলিভার্ড পার্সেল তালিকা (সেটেলমেন্ট বাকি)"}
                </span>
                <span className="text-xs text-slate-400">
                  {isEn
                    ? `(${courierReceivables.pendingConsignments.length} parcels)`
                    : `(${courierReceivables.pendingConsignments.length} টি পার্সেল)`}
                </span>
              </div>

              {/* Settlement Action Button */}
              <div className="flex items-center gap-2">
                {selectedConsignments.length > 0 && (
                  <button
                    onClick={() => setIsSettleModalOpen(true)}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-full text-xs font-bold flex items-center gap-1.5 shadow-md shadow-emerald-600/20 transition active:scale-95"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>
                      {isEn
                        ? `Settle ${selectedConsignments.length} Parcels (৳${selectedPayoutSum.toLocaleString()})`
                        : `${selectedConsignments.length} টি পার্সেল সেটেল করুন (৳${selectedPayoutSum.toLocaleString()})`}
                    </span>
                  </button>
                )}
                <button
                  onClick={() => refetchCourier()}
                  className="p-2 border border-slate-200 hover:bg-slate-100 rounded-full text-slate-600 transition"
                  title={isEn ? "Refresh" : "রিফ্রেশ করুন"}
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50/70 border-b border-slate-100 text-slate-400 font-semibold uppercase tracking-wider text-[10px]">
                    <th className="py-3 px-4 w-10">
                      <input
                        type="checkbox"
                        checked={
                          courierReceivables.pendingConsignments.length > 0 &&
                          selectedConsignments.length === courierReceivables.pendingConsignments.length
                        }
                        onChange={selectAllPendingConsignments}
                        className="rounded text-emerald-600 focus:ring-emerald-500"
                      />
                    </th>
                    <th className="py-3 px-4">{isEn ? "Courier" : "Courier"}</th>
                    <th className="py-3 px-4">{isEn ? "Consignment / Tracking" : "Consignment / Tracking"}</th>
                    <th className="py-3 px-4">{isEn ? "Order # & Customer" : "Order # & Customer"}</th>
                    <th className="py-3 px-4 text-right">{isEn ? "COD To Collect" : "COD To Collect"}</th>
                    <th className="py-3 px-4 text-right">{isEn ? "Delivery Charge" : "Delivery Charge"}</th>
                    <th className="py-3 px-4 text-right">{isEn ? "Expected Payout" : "Expected Payout"}</th>
                    <th className="py-3 px-4 text-center">{isEn ? "Status" : "Status"}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {courierLoading ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-slate-400">
                        <div className="w-6 h-6 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                        <span>{isEn ? "Calculating courier receivables..." : "কুরিয়ার পাওনা হিসাব করা হচ্ছে..."}</span>
                      </td>
                    </tr>
                  ) : courierReceivables.pendingConsignments.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-emerald-600">
                        <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2 opacity-80" />
                        <p className="font-semibold text-slate-800">
                          {isEn ? "No pending courier receivables!" : "কোনো বকেয়া কুরিয়ার পাওনা নেই!"}
                        </p>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          {isEn
                            ? "All delivered parcel collections have been deposited to your bank or mobile wallet."
                            : "সকল ডেলিভার্ড পার্সেলের টাকা কুরিয়ার থেকে ব্যাংক বা বিকাশে জমা হয়ে গেছে।"}
                        </p>
                      </td>
                    </tr>
                  ) : (
                    courierReceivables.pendingConsignments.map((c: any) => {
                      const isSelected = selectedConsignments.includes(c.consignmentRowId);
                      return (
                        <tr
                          key={c.consignmentRowId}
                          onClick={() => toggleConsignment(c.consignmentRowId)}
                          className={`hover:bg-slate-50/70 transition cursor-pointer ${
                            isSelected ? "bg-emerald-50/40" : ""
                          }`}
                        >
                          <td className="py-3.5 px-4" onClick={(e) => e.stopPropagation()}>
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleConsignment(c.consignmentRowId)}
                              className="rounded text-emerald-600 focus:ring-emerald-500"
                            />
                          </td>
                          <td className="py-3.5 px-4">
                            <span className="font-bold text-slate-900 bg-slate-100 px-2 py-0.5 rounded text-[10px]">
                              {c.courierName}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 font-mono font-bold text-slate-700">
                            {c.consignmentId || c.trackingCode || "—"}
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="font-semibold text-slate-800">
                              #{c.orderNumber} · {c.customerName}
                            </div>
                            <div className="text-[10px] text-slate-400 font-mono">{c.customerPhone}</div>
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono text-slate-600">
                            ৳{c.codToCollect.toLocaleString()}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono text-rose-500">
                            -৳{c.deliveryCharge.toLocaleString()}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono font-bold text-emerald-600 text-sm">
                            ৳{c.expectedPayout.toLocaleString()}
                          </td>
                          <td className="py-3.5 px-4 text-center">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                              UNPAID
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: CUSTOMER DUE LEDGER (কাস্টমারের বকেয়া ও হিসাব খাতা)                 */}
      {/* ========================================================================= */}
      {activeTab === "CUSTOMER_DUES" && (
        <div className="space-y-6">
          {/* Customer Due KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Total Due */}
            <div className="bg-white rounded-3xl p-5 border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.02)] flex items-center justify-between">
              <div>
                <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                  {isEn ? "Total Customer Due" : "মোট কাস্টমার বকেয়া (Total Due)"}
                </span>
                <div className="text-2xl font-black text-rose-600 mt-1">
                  ৳{customerDues.kpi.totalDueAmount.toLocaleString()}
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  {isEn
                    ? `Receivable from ${customerDues.kpi.activeDueCount} customers`
                    : `${customerDues.kpi.activeDueCount} জন কাস্টমারের কাছে পাওনা`}
                </div>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-rose-50 flex items-center justify-center text-rose-600 shrink-0 shadow-inner">
                <Users className="w-6 h-6" />
              </div>
            </div>

            {/* Total Collected */}
            <div className="bg-white rounded-3xl p-5 border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.02)] flex items-center justify-between">
              <div>
                <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                  {isEn ? "Total Collected" : "মোট সংগৃহীত (Total Collected)"}
                </span>
                <div className="text-2xl font-black text-emerald-600 mt-1">
                  ৳{customerDues.kpi.totalCollectedAmount.toLocaleString()}
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  {isEn ? "Collected via Cash & MFS" : "ক্যাশ ও MFS-এ আদায়কৃত"}
                </div>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 flex items-center justify-center text-emerald-600 shrink-0 shadow-inner">
                <CheckCircle2 className="w-6 h-6" />
              </div>
            </div>

            {/* Settled Count */}
            <div className="bg-white rounded-3xl p-5 border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.02)] flex items-center justify-between">
              <div>
                <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                  {isEn ? "Settled Accounts" : "পরিশোধিত হিসাব (Settled Accounts)"}
                </span>
                <div className="text-2xl font-black text-indigo-600 mt-1">
                  {customerDues.kpi.settledDueCount}
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  {isEn ? "Fully cleared customer accounts" : "সম্পূর্ণ বকেয়ামুক্ত অর্ডার"}
                </div>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-indigo-50 flex items-center justify-center text-indigo-600 shrink-0 shadow-inner">
                <Building2 className="w-6 h-6" />
              </div>
            </div>

            {/* Add New Due Button Card */}
            <div
              onClick={() => setIsCreateDueModalOpen(true)}
              className="bg-gradient-to-tr from-emerald-600 to-teal-700 rounded-3xl p-5 text-white flex flex-col justify-center items-center cursor-pointer shadow-lg hover:shadow-xl transition active:scale-95 text-center group"
            >
              <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center mb-2 group-hover:scale-110 transition">
                <Plus className="w-5 h-5 text-white" />
              </div>
              <span className="font-bold text-sm">
                {isEn ? "Add New Due Entry" : "নতুন বকেয়া এন্ট্রি তৈরি করুন"}
              </span>
              <span className="text-[10px] text-emerald-100 mt-0.5">
                {isEn ? "Manual order or customer credit" : "অর্ডার বা কাস্টমারের বকেয়া খাতা"}
              </span>
            </div>
          </div>

          {/* Search, Filter & Customer Table */}
          <div className="bg-white rounded-3xl border border-slate-100 shadow-[0_4px_25px_rgba(0,0,0,0.03)] overflow-hidden">
            <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2 flex-1 max-w-md">
                <div className="relative w-full">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={customerSearch}
                    onChange={(e) => setCustomerSearch(e.target.value)}
                    placeholder={isEn ? "Search by customer name, phone or order #..." : "কাস্টমারের নাম, ফোন বা অর্ডার # খুঁজুন..."}
                    className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-200 rounded-full bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>
              </div>

              {/* Status Filters */}
              <div className="flex items-center gap-2">
                {(["ALL", "DUE", "PARTIALLY_PAID", "SETTLED"] as const).map((s) => (
                  <button
                    key={s}
                    onClick={() => setStatusFilter(s)}
                    className={`px-3 py-1 rounded-full text-xs font-semibold transition ${
                      statusFilter === s
                        ? "bg-slate-900 text-white font-bold"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    {s === "ALL" ? "All" : s === "DUE" ? "Due" : s === "PARTIALLY_PAID" ? "Partial" : "Settled"}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50/70 border-b border-slate-100 text-slate-400 font-semibold uppercase tracking-wider text-[10px]">
                    <th className="py-3 px-4">Customer Name & Phone</th>
                    <th className="py-3 px-4">Linked Order</th>
                    <th className="py-3 px-4 text-right">Total Bill</th>
                    <th className="py-3 px-4 text-right">Paid Amount</th>
                    <th className="py-3 px-4 text-right">Remaining Due</th>
                    <th className="py-3 px-4 text-center">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {customerLoading ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-slate-400">
                        <div className="w-6 h-6 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                        <span>{isEn ? "Loading customer dues..." : "কাস্টমার বকেয়া লোড হচ্ছে..."}</span>
                      </td>
                    </tr>
                  ) : customerDues.dues.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-slate-400 text-xs">
                        {isEn ? "No customer due records found." : "কোনো বকেয়া রেকর্ড পাওয়া যায়নি।"}
                      </td>
                    </tr>
                  ) : (
                    customerDues.dues.map((d: any) => {
                      const isDue = d.dueAmount > 0;
                      return (
                        <tr key={d.id} className="hover:bg-slate-50/70 transition">
                          <td className="py-3.5 px-4">
                            <div className="font-semibold text-slate-900">{d.customerName}</div>
                            <div className="text-[10px] text-slate-400 font-mono flex items-center gap-1">
                              <Phone className="w-2.5 h-2.5 text-slate-400" />
                              <span>{d.customerPhone}</span>
                            </div>
                          </td>
                          <td className="py-3.5 px-4 font-mono font-medium text-slate-700">
                            {d.orderNumber ? `#${d.orderNumber}` : "Manual Entry"}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono text-slate-800">
                            ৳{d.totalBill.toLocaleString()}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono text-emerald-600 font-medium">
                            ৳{d.paidAmount.toLocaleString()}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono font-bold text-sm">
                            <span className={isDue ? "text-rose-600" : "text-slate-400"}>
                              ৳{d.dueAmount.toLocaleString()}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-center">
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                                d.status === "SETTLED"
                                   ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                  : d.status === "PARTIALLY_PAID"
                                  ? "bg-amber-50 text-amber-700 border-amber-200"
                                  : "bg-rose-50 text-rose-700 border-rose-200"
                              }`}
                            >
                              {d.status}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-right space-x-2">
                            {isDue && (
                              <>
                                {/* Record Payment */}
                                <button
                                  onClick={() => {
                                    setSelectedDueForPayment(d);
                                    setPaymentAmount(d.dueAmount);
                                  }}
                                  className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded-full text-[10px] font-bold border border-emerald-200/60 transition active:scale-95 inline-flex items-center gap-1"
                                >
                                  <DollarSign className="w-3 h-3" />
                                  <span>{isEn ? "Record Payment" : "পেমেন্ট জমা"}</span>
                                </button>

                                {/* Send WhatsApp Reminder */}
                                <button
                                  onClick={() =>
                                    sendReminderMutation.mutate({ dueId: d.id, channel: "WHATSAPP" })
                                  }
                                  disabled={sendReminderMutation.isPending}
                                  className="px-2.5 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-full text-[10px] font-bold border border-indigo-200/60 transition active:scale-95 inline-flex items-center gap-1"
                                  title={isEn ? "Send payment reminder via WhatsApp" : "হোয়াটসঅ্যাপে বকেয়া তাগিদ মেসেজ পাঠান"}
                                >
                                  <Send className="w-3 h-3" />
                                  <span>{isEn ? "Send Reminder" : "তাগিদ পাঠান"}</span>
                                </button>
                              </>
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
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 1: SETTLE COURIER CONSIGNMENTS                                      */}
      {/* ========================================================================= */}
      {isSettleModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Truck className="w-5 h-5 text-emerald-600" />
                  <span>{isEn ? "Record Courier Settlement" : "কুরিয়ার সেটেলমেন্ট রেকর্ড করুন"}</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {isEn
                    ? `Settlement of ৳${selectedPayoutSum.toLocaleString()} for ${selectedConsignments.length} parcels`
                    : `${selectedConsignments.length} টি পার্সেলের জন্য ৳${selectedPayoutSum.toLocaleString()} টাকা সেটেলমেন্ট`}
                </p>
              </div>
              <button
                onClick={() => setIsSettleModalOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  {isEn ? "Courier Partner:" : "কুরিয়ার পার্টনার:"}
                </label>
                <select
                  value={settleCourierName}
                  onChange={(e: any) => setSettleCourierName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                >
                  <option value="STEADFAST">Steadfast Courier</option>
                  <option value="PATHAO">Pathao Courier</option>
                  <option value="REDX">RedX Logistics</option>
                </select>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  {isEn ? "Deposit Account / Payment Method:" : "পেমেন্ট মেথড (টাকা যেখানে ঢুকেছে):"}
                </label>
                <select
                  value={settleMethod}
                  onChange={(e: any) => setSettleMethod(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                >
                  <option value="BANK">{isEn ? "Bank Transfer (Bank Account)" : "Bank Transfer (ব্যাংক একাউন্ট)"}</option>
                  <option value="BKASH">bKash Merchant</option>
                  <option value="NAGAD">Nagad Merchant</option>
                  <option value="CASH">{isEn ? "Cash Deposit" : "Cash Deposit"}</option>
                </select>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  {isEn ? "Courier Invoice / Batch Reference (Optional):" : "কুরিয়ার ইনভয়েস / ব্যাচ রেফারেন্স (ঐচ্ছিক):"}
                </label>
                <input
                  type="text"
                  value={settleBatchRef}
                  onChange={(e) => setSettleBatchRef(e.target.value)}
                  placeholder={isEn ? "e.g. INV-2026-ST-881" : "যেমন: INV-2026-ST-881"}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  {isEn ? "Bank or MFS Reference / TrxID (Optional):" : "ব্যাংক বা MFS রেফারেন্স (ঐচ্ছিক):"}
                </label>
                <input
                  type="text"
                  value={settleBankRef}
                  onChange={(e) => setSettleBankRef(e.target.value)}
                  placeholder="City Bank A/C / TrxID #..."
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-2xl flex justify-between items-center text-xs">
                <span className="font-semibold text-emerald-800">
                  {isEn ? "Total Settlement Amount:" : "মোট সেটেলমেন্ট অ্যামাউন্ট:"}
                </span>
                <span className="font-black text-emerald-900 text-base">৳{selectedPayoutSum.toLocaleString()} BDT</span>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => setIsSettleModalOpen(false)}
                className="px-4 py-2 border border-slate-200 rounded-full text-xs font-bold text-slate-600 hover:bg-slate-100 transition"
              >
                {isEn ? "Cancel" : "বাতিল"}
              </button>
              <button
                onClick={() =>
                  settleMutation.mutate({
                    courierName: settleCourierName,
                    consignmentIds: selectedConsignments,
                    batchReference: settleBatchRef || undefined,
                    settledAmount: selectedPayoutSum,
                    settlementMethod: settleMethod,
                    bankReference: settleBankRef || undefined,
                    notes: settleNotes || undefined,
                  })
                }
                disabled={settleMutation.isPending}
                className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-full text-xs font-bold shadow-md shadow-emerald-500/20 transition flex items-center gap-1.5"
              >
                <Check className="w-3.5 h-3.5" />
                <span>
                  {settleMutation.isPending
                    ? (isEn ? "Settling..." : "সেটেল হচ্ছে...")
                    : (isEn ? "Confirm Settlement" : "কনফার্ম সেটেলমেন্ট")}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 2: CREATE CUSTOMER DUE ENTRY                                        */}
      {/* ========================================================================= */}
      {isCreateDueModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Users className="w-5 h-5 text-indigo-600" />
                  <span>{isEn ? "New Customer Due Entry" : "নতুন কাস্টমার বকেয়া এন্ট্রি"}</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {isEn ? "Enter customer details and outstanding balance" : "কাস্টমারের নাম ও বকেয়া টাকার পরিমাণ দিন"}
                </p>
              </div>
              <button
                onClick={() => setIsCreateDueModalOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  {isEn ? "Customer Name *:" : "কাস্টমারের নাম *:"}
                </label>
                <input
                  type="text"
                  value={createName}
                  onChange={(e) => setCreateName(e.target.value)}
                  placeholder={isEn ? "e.g. Tanvir Ahmed" : "যেমন: তানভীর আহমেদ"}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  {isEn ? "Phone Number (01XXXXXXXXX) *:" : "ফোন নম্বর (01XXXXXXXXX) *:"}
                </label>
                <input
                  type="text"
                  value={createPhone}
                  onChange={(e) => setCreatePhone(e.target.value)}
                  placeholder="01712345678"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    {isEn ? "Total Bill (৳) *:" : "মোট বিল (৳) *:"}
                  </label>
                  <input
                    type="number"
                    value={createTotalBill}
                    onChange={(e) => setCreateTotalBill(Number(e.target.value))}
                    placeholder="2500"
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    {isEn ? "Advance / Paid (৳):" : "অগ্রিম জমা (৳):"}
                  </label>
                  <input
                    type="number"
                    value={createPaidAmount}
                    onChange={(e) => setCreatePaidAmount(Number(e.target.value))}
                    placeholder="500"
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  {isEn ? "Notes or Item Details:" : "নোট বা পণ্যের বিবরণ:"}
                </label>
                <input
                  type="text"
                  value={createNotes}
                  onChange={(e) => setCreateNotes(e.target.value)}
                  placeholder={isEn ? "Item description or promise date..." : "বকেয়া পণ্যের বিবরণ বা প্রতিশ্রুতি তারিখ..."}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => setIsCreateDueModalOpen(false)}
                className="px-4 py-2 border border-slate-200 rounded-full text-xs font-bold text-slate-600 hover:bg-slate-100 transition"
              >
                {isEn ? "Cancel" : "বাতিল"}
              </button>
              <button
                onClick={() =>
                  createDueMutation.mutate({
                    customerName: createName,
                    customerPhone: createPhone,
                    totalBill: Number(createTotalBill),
                    paidAmount: Number(createPaidAmount || 0),
                    notes: createNotes || undefined,
                  })
                }
                disabled={!createName || !createPhone || !createTotalBill || createDueMutation.isPending}
                className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-full text-xs font-bold shadow-md shadow-indigo-500/20 transition flex items-center gap-1.5"
              >
                <Check className="w-3.5 h-3.5" />
                <span>
                  {createDueMutation.isPending
                    ? (isEn ? "Saving..." : "তৈরি হচ্ছে...")
                    : (isEn ? "Save Due Entry" : "এন্ট্রি সেভ করুন")}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 3: RECORD CUSTOMER PAYMENT                                          */}
      {/* ========================================================================= */}
      {selectedDueForPayment && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <DollarSign className="w-5 h-5 text-emerald-600" />
                  <span>{isEn ? "Record Due Payment" : "বকেয়া পেমেন্ট জমা নিন"}</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {selectedDueForPayment.customerName} ({selectedDueForPayment.customerPhone})
                </p>
              </div>
              <button
                onClick={() => setSelectedDueForPayment(null)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-500 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100 text-xs space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-500">{isEn ? "Total Bill:" : "মোট বিল:"}</span>
                <span className="font-mono font-bold text-slate-800">৳{selectedDueForPayment.totalBill.toLocaleString()}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">{isEn ? "Previously Paid:" : "পূর্বে পরিশোধিত:"}</span>
                <span className="font-mono font-bold text-emerald-600">৳{selectedDueForPayment.paidAmount.toLocaleString()}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">{isEn ? "Current Due:" : "বর্তমান বকেয়া:"}</span>
                <span className="font-mono font-black text-rose-600 text-sm">৳{selectedDueForPayment.dueAmount.toLocaleString()}</span>
              </div>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  {isEn ? "Payment Amount (৳) *:" : "জমার পরিমাণ (৳) *:"}
                </label>
                <input
                  type="number"
                  value={paymentAmount}
                  onChange={(e) => setPaymentAmount(Number(e.target.value))}
                  placeholder="500"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono font-bold text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  {isEn ? "Payment Method:" : "পেমেন্ট মেথড:"}
                </label>
                <select
                  value={paymentMethod}
                  onChange={(e: any) => setPaymentMethod(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                >
                  <option value="BKASH">bKash Personal / Merchant</option>
                  <option value="NAGAD">Nagad</option>
                  <option value="BANK">Bank Transfer</option>
                  <option value="CASH">{isEn ? "Cash Deposit" : "Cash (ক্যাশ গ্রহণ)"}</option>
                  <option value="OTHER">{isEn ? "Other" : "Other"}</option>
                </select>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  {isEn ? "TrxID / Voucher Reference (Optional):" : "TrxID / ভাউচার রেফারেন্স (ঐচ্ছিক):"}
                </label>
                <input
                  type="text"
                  value={paymentTrxId}
                  onChange={(e) => setPaymentTrxId(e.target.value)}
                  placeholder={isEn ? "bKash / Nagad or Bank Transaction ID..." : "বিকাশ বা ব্যাংকের ট্রানজেকশন আইডি..."}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => setSelectedDueForPayment(null)}
                className="px-4 py-2 border border-slate-200 rounded-full text-xs font-bold text-slate-600 hover:bg-slate-100 transition"
              >
                {isEn ? "Cancel" : "বাতিল"}
              </button>
              <button
                onClick={() =>
                  recordPaymentMutation.mutate({
                    dueId: selectedDueForPayment.id,
                    payload: {
                      amount: Number(paymentAmount),
                      paymentMethod,
                      trxId: paymentTrxId || undefined,
                      notes: paymentNotes || undefined,
                    },
                  })
                }
                disabled={!paymentAmount || Number(paymentAmount) <= 0 || recordPaymentMutation.isPending}
                className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-full text-xs font-bold shadow-md shadow-emerald-500/20 transition flex items-center gap-1.5"
              >
                <Check className="w-3.5 h-3.5" />
                <span>
                  {recordPaymentMutation.isPending
                    ? (isEn ? "Saving..." : "সেভ হচ্ছে...")
                    : (isEn ? "Confirm Payment" : "পেমেন্ট নিশ্চিত করুন")}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
