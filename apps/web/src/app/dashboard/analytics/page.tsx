"use client";

import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useLanguage } from "@/lib/language-context";
import {
  TrendingUp,
  AlertTriangle,
  FileSpreadsheet,
  CheckCircle2,
  Calendar,
  DollarSign,
  ShieldAlert,
  ChevronLeft,
  ChevronRight,
  Package,
  Truck,
  ArrowDownRight,
  ArrowUpRight,
  ShoppingCart,
  Percent,
  BarChart3,
  Layers,
  Store,
  MessageSquare,
  Phone,
  RefreshCw,
} from "lucide-react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

export default function AnalyticsPage() {
  const { language } = useLanguage();
  const isEn = language === "en";

  const [activeTab, setActiveTab] = useState<"PNL_TOTAL" | "REMITTANCE_AUDIT">("PNL_TOTAL");
  const [dateFrom, setDateFrom] = useState<string>(
    new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString().split("T")[0]
  );
  const [dateTo, setDateTo] = useState<string>(new Date().toISOString().split("T")[0]);
  const [activePreset, setActivePreset] = useState<"TODAY" | "7D" | "30D" | "MONTH">("30D");
  const [page, setPage] = useState(1);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const toIsoFrom = `${dateFrom}T00:00:00.000Z`;
  const toIsoTo = `${dateTo}T23:59:59.999Z`;

  // 1. Total Reporting & P&L Query
  const {
    data: totalReport,
    isLoading: totalReportLoading,
    refetch: refetchTotalReport,
  } = useQuery({
    queryKey: ["total-reporting", dateFrom, dateTo],
    queryFn: async () => {
      const res = await api.get(
        `/reports/total-reporting?dateFrom=${toIsoFrom}&dateTo=${toIsoTo}`
      );
      return res.data?.data;
    },
    refetchInterval: 30_000,
  });

  // 2. Courier Remittance Audit Query — paginated
  const {
    data: remitData,
    isLoading: remitLoading,
    refetch: refetchRemit,
  } = useQuery({
    queryKey: ["remittance-audit", dateFrom, dateTo, page],
    queryFn: async () => {
      const res = await api.get(
        `/reports/remittance-audit?dateFrom=${toIsoFrom}&dateTo=${toIsoTo}&page=${page}&limit=25`
      );
      return res.data?.data;
    },
    refetchInterval: 30_000,
  });

  const pnl = totalReport?.pnl || {
    grossRevenue: 0,
    totalDiscounts: 0,
    netSalesRevenue: 0,
    totalCogs: 0,
    grossProfit: 0,
    grossMarginPercent: 0,
    courierFreightPaid: 0,
    customerDeliveryFeeCollected: 0,
    netFreightExpense: 0,
    rtoCostLeakage: 0,
    netProfit: 0,
    netMarginPercent: 0,
  };

  const fulfillment = totalReport?.fulfillment || {
    totalOrders: 0,
    deliveredOrders: 0,
    deliverySuccessRatePercent: 0,
    rtoReturnedOrders: 0,
    rtoRatePercent: 0,
    inTransitOrders: 0,
    cancelledOrders: 0,
    pendingOrders: 0,
  };

  const topProducts = totalReport?.topProducts || [];
  const channelPerformance = totalReport?.channelPerformance || [];
  const dailyTrend = totalReport?.dailyTrend || [];

  const chartData = dailyTrend.map((t: any) => ({
    period: t.label,
    revenue: t.grossRevenue,
    orders: t.totalOrders,
    delivered: t.deliveredOrders,
    rto: t.rtoOrders,
  }));

  const setPreset = (preset: "TODAY" | "7D" | "30D" | "MONTH") => {
    setActivePreset(preset);
    setPage(1);
    const today = new Date();
    const todayStr = today.toISOString().split("T")[0];

    if (preset === "TODAY") {
      setDateFrom(todayStr);
      setDateTo(todayStr);
    } else if (preset === "7D") {
      const past = new Date(Date.now() - 7 * 24 * 3600 * 1000);
      setDateFrom(past.toISOString().split("T")[0]);
      setDateTo(todayStr);
    } else if (preset === "30D") {
      const past = new Date(Date.now() - 30 * 24 * 3600 * 1000);
      setDateFrom(past.toISOString().split("T")[0]);
      setDateTo(todayStr);
    } else if (preset === "MONTH") {
      const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
      setDateFrom(firstDay.toISOString().split("T")[0]);
      setDateTo(todayStr);
    }
  };

  // CSV Export handler (dynamically adapts based on active tab)
  const handleExportCsv = async () => {
    setExporting(true);
    setExportError(null);
    try {
      if (activeTab === "PNL_TOTAL") {
        const res = await api.get(
          `/reports/total-reporting/export?dateFrom=${toIsoFrom}&dateTo=${toIsoTo}`,
          { responseType: "blob" }
        );
        const url = window.URL.createObjectURL(
          new Blob([res.data as BlobPart], { type: "text/csv;charset=utf-8" })
        );
        const link = document.createElement("a");
        link.setAttribute("href", url);
        link.setAttribute("download", `pnl_total_reporting_${dateFrom}_to_${dateTo}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.URL.revokeObjectURL(url);
      } else {
        const res = await api.get(
          `/reports/remittance-audit/export?dateFrom=${toIsoFrom}&dateTo=${toIsoTo}`,
          { responseType: "blob" }
        );
        const url = window.URL.createObjectURL(
          new Blob([res.data as BlobPart], { type: "text/csv;charset=utf-8" })
        );
        const link = document.createElement("a");
        link.setAttribute("href", url);
        link.setAttribute("download", `courier_remittance_audit_${dateFrom}_to_${dateTo}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.URL.revokeObjectURL(url);
      }
    } catch {
      setExportError("Failed to export report CSV. Please check your network and session.");
    } finally {
      setExporting(false);
    }
  };

  const discrepancies: any[] = remitData?.discrepancies || [];
  const summary = remitData?.summary || {
    unreconciledCount: remitData?.unreconciledCount ?? 0,
    totalDiscrepancyAmount: remitData?.totalDiscrepancyAmount ?? 0,
    totalShortfallAmount: 0,
    totalOverpaymentAmount: 0,
  };
  const totalShortfall = summary.totalShortfallAmount ?? 0;
  const totalOverpayment = summary.totalOverpaymentAmount ?? 0;
  const totalDiscrepancyAmount = summary.totalDiscrepancyAmount ?? 0;
  const unreconciledCount = summary.unreconciledCount ?? 0;
  const pagination = remitData?.pagination || { page: 1, limit: 25, total: 0, totalPages: 0 };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header & Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-gradient-to-tr from-indigo-600 to-purple-600 text-white rounded-xl shadow-md shadow-indigo-500/20">
              <BarChart3 className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900 tracking-tight">
                {isEn ? "Total Reporting & Financial Intelligence" : "Total Reporting & Financial Intelligence (লাভ-ক্ষতি ও অ্যানালিটিক্স)"}
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                {isEn
                  ? "P&L profitability, COGS, courier delivery vs RTO rates, top selling products & channel breakdown"
                  : "P&L লাভ-ক্ষতি, COGS, কুরিয়ার ডেলিভারি বনাম RTO রেট, টপ সেলিং প্রোডাক্ট ও চ্যানেল রিপোর্ট"}
              </p>
            </div>
          </div>
        </div>

        {/* Date Range Selector & Action Pills */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Quick Preset Buttons */}
          <div className="flex items-center bg-slate-100 p-1 rounded-full text-xs font-semibold">
            {(["TODAY", "7D", "30D", "MONTH"] as const).map((p) => (
              <button
                key={p}
                onClick={() => setPreset(p)}
                className={`px-3 py-1 rounded-full transition ${
                  activePreset === p
                    ? "bg-white text-slate-900 shadow-sm font-bold"
                    : "text-slate-500 hover:text-slate-900"
                }`}
              >
                {p === "TODAY" ? "Today" : p === "7D" ? "7 Days" : p === "30D" ? "30 Days" : "This Month"}
              </button>
            ))}
          </div>

          {/* Date Picker Input */}
          <div className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-full px-3 py-1.5 shadow-sm text-xs">
            <Calendar className="w-3.5 h-3.5 text-indigo-600" />
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setPage(1);
              }}
              className="bg-transparent border-none text-slate-700 font-medium focus:outline-none"
            />
            <span className="text-slate-400">to</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setPage(1);
              }}
              className="bg-transparent border-none text-slate-700 font-medium focus:outline-none"
            />
          </div>

          {/* Export CSV Button */}
          <button
            onClick={handleExportCsv}
            disabled={exporting}
            className="px-3.5 py-1.5 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-40 text-slate-700 text-xs font-bold rounded-full shadow-sm flex items-center gap-1.5 transition active:scale-95"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
            <span>{exporting ? "Exporting..." : "Export CSV"}</span>
          </button>
        </div>
      </div>

      {/* Main Mode Navigation Tabs */}
      <div className="flex items-center border-b border-slate-200 gap-6">
        <button
          onClick={() => setActiveTab("PNL_TOTAL")}
          className={`pb-3 text-sm font-bold transition flex items-center gap-2 border-b-2 -mb-px ${
            activeTab === "PNL_TOTAL"
              ? "border-indigo-600 text-indigo-600"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <TrendingUp className="w-4 h-4" />
          <span>📑 Total Reporting & P&L Analytics</span>
        </button>

        <button
          onClick={() => setActiveTab("REMITTANCE_AUDIT")}
          className={`pb-3 text-sm font-bold transition flex items-center gap-2 border-b-2 -mb-px ${
            activeTab === "REMITTANCE_AUDIT"
              ? "border-indigo-600 text-indigo-600"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <Truck className="w-4 h-4" />
          <span>🚚 Courier Remittance Audit</span>
          {unreconciledCount > 0 && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700">
              {unreconciledCount}
            </span>
          )}
        </button>
      </div>

      {exportError && (
        <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-2xl text-xs font-semibold flex items-center justify-between gap-2">
          <span>{exportError}</span>
          <button onClick={() => setExportError(null)} className="text-[10px] font-bold text-rose-500 hover:text-rose-700">
            Dismiss
          </button>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 1: TOTAL REPORTING & PROFIT & LOSS (P&L) ANALYTICS                    */}
      {/* ========================================================================= */}
      {activeTab === "PNL_TOTAL" && (
        <div className="space-y-6">
          {/* Executive P&L Key Performance Metric Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3.5">
            {/* 1. Gross Revenue */}
            <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.02)] space-y-1">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                <DollarSign className="w-3.5 h-3.5 text-blue-500" />
                Gross Sales
              </span>
              <div className="text-xl font-black text-slate-900">
                ৳{pnl.grossRevenue.toLocaleString()}
              </div>
              <div className="text-[10px] text-slate-400">
                Discounts: -৳{pnl.totalDiscounts.toLocaleString()}
              </div>
            </div>

            {/* 2. Total COGS */}
            <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.02)] space-y-1">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                <Package className="w-3.5 h-3.5 text-amber-500" />
                Product COGS
              </span>
              <div className="text-xl font-black text-slate-900">
                ৳{pnl.totalCogs.toLocaleString()}
              </div>
              <div className="text-[10px] text-slate-400">
                {isEn ? "Direct cost of goods sold" : "পণ্য ক্রয়ের মোট খরচ"}
              </div>
            </div>

            {/* 3. Gross Profit */}
            <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.02)] space-y-1">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                <TrendingUp className="w-3.5 h-3.5 text-indigo-500" />
                Gross Profit
              </span>
              <div className="text-xl font-black text-indigo-600">
                ৳{pnl.grossProfit.toLocaleString()}
              </div>
              <div className="text-[10px] text-indigo-500 font-bold">
                {pnl.grossMarginPercent}% Gross Margin
              </div>
            </div>

            {/* 4. Courier Freight Expense */}
            <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.02)] space-y-1">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                <Truck className="w-3.5 h-3.5 text-slate-500" />
                Net Freight Cost
              </span>
              <div className="text-xl font-black text-slate-900">
                ৳{pnl.netFreightExpense.toLocaleString()}
              </div>
              <div className="text-[10px] text-slate-400">
                Paid: ৳{pnl.courierFreightPaid} · Coll: ৳{pnl.customerDeliveryFeeCollected}
              </div>
            </div>

            {/* 5. RTO Cost Leakage (Direct Red Alert) */}
            <div className="bg-white rounded-2xl p-4 border border-rose-100 shadow-[0_4px_20px_rgba(0,0,0,0.02)] space-y-1">
              <span className="text-[10px] font-bold text-rose-500 uppercase tracking-wider flex items-center gap-1">
                <ShieldAlert className="w-3.5 h-3.5 text-rose-600" />
                RTO Loss Leakage
              </span>
              <div className="text-xl font-black text-rose-600">
                ৳{pnl.rtoCostLeakage.toLocaleString()}
              </div>
              <div className="text-[10px] text-rose-500 font-medium">
                {isEn ? "Courier loss on return parcels" : "রিটার্ন পার্সেলের কুরিয়ার লস"}
              </div>
            </div>

            {/* 6. Net Profit (True Bottom Line) */}
            <div className="bg-gradient-to-br from-indigo-900 to-slate-900 rounded-2xl p-4 text-white shadow-lg space-y-1">
              <span className="text-[10px] font-bold text-indigo-200 uppercase tracking-wider flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                True Net Profit
              </span>
              <div className={`text-xl font-black ${pnl.netProfit >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                ৳{pnl.netProfit.toLocaleString()}
              </div>
              <div className="text-[10px] text-indigo-200 font-bold">
                {pnl.netMarginPercent}% Net Margin
              </div>
            </div>
          </div>

          {/* Fulfillment & RTO Rate Visual Bar */}
          <div className="bg-white p-5 rounded-3xl border border-slate-100 shadow-[0_4px_25px_rgba(0,0,0,0.03)] space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <span>{isEn ? "Courier Delivery vs Return (RTO) Rate" : "কুরিয়ার ডেলিভারি বনাম রিটার্ন (RTO) রেট"}</span>
                  <span className="text-xs font-semibold text-slate-400">
                    {isEn ? `(${fulfillment.totalOrders} total orders)` : `(${fulfillment.totalOrders} মোট অর্ডার)`}
                  </span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {isEn ? "Delivered vs returned parcel conversion ratio" : "সফল ডেলিভারি ও রিটার্ন পার্সেলের অনুপাত"}
                </p>
              </div>

              <div className="flex items-center gap-4 text-xs">
                <div className="flex items-center gap-1.5">
                  <div className="w-3 h-3 rounded-full bg-emerald-500" />
                  <span className="font-bold text-slate-700">Delivered: {fulfillment.deliveredOrders} ({fulfillment.deliverySuccessRatePercent}%)</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="w-3 h-3 rounded-full bg-rose-500" />
                  <span className="font-bold text-slate-700">RTO: {fulfillment.rtoReturnedOrders} ({fulfillment.rtoRatePercent}%)</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="w-3 h-3 rounded-full bg-blue-500" />
                  <span className="font-bold text-slate-700">In-Transit: {fulfillment.inTransitOrders}</span>
                </div>
              </div>
            </div>

            {/* Segmented Progress Bar */}
            <div className="w-full bg-slate-100 h-3 rounded-full overflow-hidden flex">
              <div
                className="bg-emerald-500 h-full transition-all duration-500"
                style={{ width: `${fulfillment.deliverySuccessRatePercent}%` }}
                title={`Delivered: ${fulfillment.deliveredOrders}`}
              />
              <div
                className="bg-rose-500 h-full transition-all duration-500"
                style={{ width: `${fulfillment.rtoRatePercent}%` }}
                title={`RTO: ${fulfillment.rtoReturnedOrders}`}
              />
              <div
                className="bg-blue-400 h-full transition-all duration-500"
                style={{
                  width: `${
                    fulfillment.totalOrders > 0
                      ? Math.max(0, 100 - fulfillment.deliverySuccessRatePercent - fulfillment.rtoRatePercent)
                      : 0
                  }%`,
                }}
                title={`In-Transit & Other: ${fulfillment.inTransitOrders}`}
              />
            </div>
          </div>

          {/* Daily Revenue Progression Chart */}
          <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-[0_4px_25px_rgba(0,0,0,0.03)] space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900 tracking-tight">
                  {isEn ? "Daily Revenue & Orders Trend" : "দৈনিক সেলস ও ডেলিভারি ট্রেন্ড (Daily Revenue & Orders)"}
                </h2>
                <p className="text-[11px] text-slate-400">
                  {isEn
                    ? `Tracking daily orders and sales performance from ${dateFrom} to ${dateTo}`
                    : `${dateFrom} থেকে ${dateTo} তারিখ পর্যন্ত প্রতিদিনের অর্ডার ও সেলস ট্র্যাকিং`}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="px-3 py-1 bg-indigo-50 text-indigo-700 text-xs font-bold rounded-full border border-indigo-200/50">
                  Live MSSQL Engine
                </span>
              </div>
            </div>

            <div className="h-72 w-full pt-2">
              {chartData.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-slate-400 text-xs">
                  <p className="font-semibold text-slate-600">No orders in this date range</p>
                  <p className="mt-1">Try widening the date range to see daily sales performance.</p>
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData} margin={{ top: 10, right: 15, left: -10, bottom: 0 }}>
                    <defs>
                      <linearGradient id="pnlWave" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#4f46e5" stopOpacity={0.4} />
                        <stop offset="100%" stopColor="#ec4899" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis dataKey="period" stroke="#94a3b8" fontSize={11} tickLine={false} />
                    <YAxis
                      stroke="#94a3b8"
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={(val) => `৳${(val / 1000).toFixed(0)}k`}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#ffffff",
                        borderColor: "#e2e8f0",
                        borderRadius: "16px",
                        fontSize: "12px",
                        boxShadow: "0 10px 25px -5px rgba(0, 0, 0, 0.08)",
                      }}
                      formatter={(val: any, name: any) =>
                        name === "revenue"
                          ? [`৳${Number(val).toLocaleString()} BDT`, "Gross Revenue"]
                          : [val, "Total Orders"]
                      }
                    />
                    <Area
                      type="monotone"
                      dataKey="revenue"
                      stroke="#4f46e5"
                      strokeWidth={3}
                      fillOpacity={1}
                      fill="url(#pnlWave)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          {/* Dual Tables: Top Selling Products & Channel Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* 1. Top Selling Products Table */}
            <div className="bg-white rounded-3xl border border-slate-100 shadow-[0_4px_25px_rgba(0,0,0,0.03)] overflow-hidden">
              <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 bg-amber-50 text-amber-600 rounded-lg">
                    <Package className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-slate-900">
                      {isEn ? "Top Selling Products" : "টপ সেলিং প্রোডাক্ট (Top Selling Products)"}
                    </h3>
                    <p className="text-[10px] text-slate-400">
                      {isEn ? "Ranked by sales volume, COGS and profit margin" : "বিক্রয়, COGS এবং লাভ অনুযায়ী সাজানো"}
                    </p>
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50/70 border-b border-slate-100 text-slate-400 font-semibold uppercase tracking-wider text-[10px]">
                      <th className="py-2.5 px-4">Product & SKU</th>
                      <th className="py-2.5 px-3 text-right">Sold</th>
                      <th className="py-2.5 px-3 text-right">Revenue</th>
                      <th className="py-2.5 px-3 text-right">Profit</th>
                      <th className="py-2.5 px-4 text-right">Margin</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {topProducts.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-slate-400 text-xs">
                          {isEn ? "No sold products found in this period." : "কোনো বিক্রিত প্রোডাক্ট পাওয়া যায়নি।"}
                        </td>
                      </tr>
                    ) : (
                      topProducts.map((p: any) => (
                        <tr key={p.productId + p.sku} className="hover:bg-slate-50/60 transition">
                          <td className="py-3 px-4">
                            <div className="font-semibold text-slate-800 line-clamp-1">{p.productTitle}</div>
                            <div className="text-[10px] text-slate-400 font-mono">SKU: {p.sku}</div>
                          </td>
                          <td className="py-3 px-3 text-right font-bold text-slate-700">
                            {p.unitsSold}
                          </td>
                          <td className="py-3 px-3 text-right font-mono font-semibold text-slate-900">
                            ৳{p.totalRevenue.toLocaleString()}
                          </td>
                          <td className="py-3 px-3 text-right font-mono font-bold text-emerald-600">
                            ৳{p.grossProfit.toLocaleString()}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              {p.marginPercent}%
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* 2. Channel Performance Table */}
            <div className="bg-white rounded-3xl border border-slate-100 shadow-[0_4px_25px_rgba(0,0,0,0.03)] overflow-hidden">
              <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 bg-blue-50 text-blue-600 rounded-lg">
                    <Layers className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-slate-900">
                      {isEn ? "Sales Channel Performance" : "চ্যানেল অনুযায়ী সেলস রিপোর্ট (Channel Report)"}
                    </h3>
                    <p className="text-[10px] text-slate-400">
                      {isEn ? "Messenger, WhatsApp, Storefront & POS breakdown" : "মেসেঞ্জার, হোয়াটসঅ্যাপ, ওয়েবসাইট ও POS তুলনা"}
                    </p>
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50/70 border-b border-slate-100 text-slate-400 font-semibold uppercase tracking-wider text-[10px]">
                      <th className="py-2.5 px-4">Channel</th>
                      <th className="py-2.5 px-3 text-right">Orders</th>
                      <th className="py-2.5 px-3 text-right">Revenue</th>
                      <th className="py-2.5 px-3 text-right">Success %</th>
                      <th className="py-2.5 px-4 text-right">RTO %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {channelPerformance.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-slate-400 text-xs">
                          {isEn ? "No channel data found." : "কোনো চ্যানেল ডাটা পাওয়া যায়নি।"}
                        </td>
                      </tr>
                    ) : (
                      channelPerformance.map((c: any) => (
                        <tr key={c.channel} className="hover:bg-slate-50/60 transition">
                          <td className="py-3 px-4">
                            <span className="font-bold text-slate-800 bg-slate-100 px-2 py-0.5 rounded text-[10px]">
                              {c.channel}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-right font-bold text-slate-700">
                            {c.totalOrders}
                          </td>
                          <td className="py-3 px-3 text-right font-mono font-semibold text-slate-900">
                            ৳{c.grossRevenue.toLocaleString()}
                          </td>
                          <td className="py-3 px-3 text-right">
                            <span className="font-bold text-emerald-600">
                              {c.deliverySuccessRatePercent}%
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                c.rtoRatePercent > 20
                                  ? "bg-rose-50 text-rose-700 border-rose-200"
                                  : "bg-slate-50 text-slate-600 border-slate-200"
                              }`}
                            >
                              {c.rtoRatePercent}%
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: COURIER REMITTANCE DISCREPANCY AUDIT TABLE                         */}
      {/* ========================================================================= */}
      {activeTab === "REMITTANCE_AUDIT" && (
        <div className="bg-white rounded-3xl border border-slate-100 shadow-[0_4px_25px_rgba(0,0,0,0.03)] overflow-hidden">
          <div className="p-5 border-b border-slate-100 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="p-1.5 bg-amber-50 text-amber-600 rounded-lg">
                <AlertTriangle className="w-4 h-4" />
              </div>
              <div>
                <span className="text-xs font-bold text-slate-800">
                  Courier Remittance Discrepancy & Overcharge Audit
                </span>
                <span className="text-xs text-slate-400 ml-2">
                  (RemittedAmount ≠ ExpectedPayout, paginated)
                </span>
              </div>
            </div>

            <div className="flex items-center gap-3 flex-wrap">
              {unreconciledCount > 0 ? (
                <>
                  <span className="text-xs font-bold text-rose-600 bg-rose-50 px-3 py-1 rounded-full border border-rose-200">
                    Shortfall: ৳{Math.abs(totalShortfall).toLocaleString()} · Overpay: ৳{totalOverpayment.toLocaleString()}
                  </span>
                  <span className="text-xs font-bold text-amber-700 bg-amber-50 px-3 py-1 rounded-full border border-amber-200">
                    Net: ৳{Math.abs(totalDiscrepancyAmount).toLocaleString()} ({unreconciledCount} items)
                  </span>
                </>
              ) : (
                <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
                  Zero Shortfall Detected
                </span>
              )}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50/70 border-b border-slate-100 text-slate-400 font-semibold uppercase tracking-wider text-[11px]">
                  <th className="py-3.5 px-5">Courier</th>
                  <th className="py-3.5 px-4">Consignment ID</th>
                  <th className="py-3.5 px-4">COD to Collect</th>
                  <th className="py-3.5 px-4">Delivery Fee</th>
                  <th className="py-3.5 px-4">Expected Payout</th>
                  <th className="py-3.5 px-4">Actual Remitted</th>
                  <th className="py-3.5 px-4">Discrepancy</th>
                  <th className="py-3.5 px-5 text-right">Audit Findings</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {remitLoading ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-slate-400">
                      <div className="w-6 h-6 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                      <span>Auditing carrier remittances...</span>
                    </td>
                  </tr>
                ) : discrepancies.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-emerald-600">
                      <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2 opacity-80" />
                      <p className="font-semibold text-slate-800">100% Remittance Reconciliation</p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        No carrier overcharges, weight slab discrepancies, or payout shortfalls detected in this period.
                      </p>
                    </td>
                  </tr>
                ) : (
                  discrepancies.map((d: any, idx: number) => {
                    const isLoss = d.discrepancy < 0;
                    return (
                      <tr key={d.consignmentRowId || idx} className="hover:bg-slate-50/70 transition">
                        <td className="py-3.5 px-5">
                          <span className="font-bold text-slate-900 bg-slate-100 px-2.5 py-1 rounded-full text-[10px]">
                            {d.courierName}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 font-mono font-semibold text-slate-700">
                          {d.consignmentId || d.trackingCode || "—"}
                        </td>
                        <td className="py-3.5 px-4 font-mono font-medium text-slate-800">
                          ৳{Number(d.codToCollect || 0).toLocaleString()}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-slate-500">
                          ৳{Number(d.deliveryCharge || 0).toLocaleString()}
                        </td>
                        <td className="py-3.5 px-4 font-mono font-bold text-slate-900">
                          ৳{Number(d.expectedPayout || 0).toLocaleString()}
                        </td>
                        <td className="py-3.5 px-4 font-mono font-bold text-slate-900">
                          ৳{Number(d.remittedAmount || 0).toLocaleString()}
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`font-mono font-black text-xs ${
                              isLoss ? "text-rose-600" : "text-emerald-600"
                            }`}
                          >
                            {isLoss ? "-" : "+"}৳{Math.abs(Number(d.discrepancy || 0)).toLocaleString()}
                          </span>
                        </td>
                        <td className="py-3.5 px-5 text-right">
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                              isLoss
                                ? "bg-rose-50 text-rose-700 border-rose-200"
                                : "bg-emerald-50 text-emerald-700 border-emerald-200"
                            }`}
                          >
                            {d.reason}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination controls */}
          {pagination.total > 0 && (
            <div className="p-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
              <span>
                Page <b className="text-slate-800">{pagination.page}</b> of{" "}
                <b className="text-slate-800">{pagination.totalPages}</b> · Total{" "}
                <b className="text-slate-800">{pagination.total}</b> discrepancies
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page <= 1}
                  className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40 transition"
                  aria-label="Previous page"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setPage((p) => (p < pagination.totalPages ? p + 1 : p))}
                  disabled={page >= pagination.totalPages}
                  className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40 transition"
                  aria-label="Next page"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
