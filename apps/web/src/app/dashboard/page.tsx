"use client";

import React from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import {
  TrendingUp,
  Package,
  Truck,
  RotateCcw,
  AlertTriangle,
  ArrowUpRight,
  ShieldAlert,
  CreditCard,
  CheckCircle2,
  Clock,
  Sparkles,
  ArrowRight,
  PhoneCall,
  Boxes,
} from "lucide-react";
import Link from "next/link";
import { useBrandColor } from "@/lib/brand-color-context";
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

export default function OverviewPage() {
  const { colorScheme } = useBrandColor();
  const dateFrom = new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString();
  const dateTo = new Date().toISOString();

  // 1. Executive KPI Query (30s background polling) — full payload: metrics + real timeSeries + channel breakdown
  const { data: kpiPayload, isLoading: kpiLoading } = useQuery({
    queryKey: ["executive-kpi", dateFrom, dateTo],
    queryFn: async () => {
      const res = await api.get(`/reports/executive-kpi?dateFrom=${dateFrom}&dateTo=${dateTo}`);
      return res.data?.data;
    },
    refetchInterval: 30_000,
  });

  // 2. Remittance Audit Query (same 30-day range as KPI)
  const { data: remitData } = useQuery({
    queryKey: ["remittance-audit", dateFrom, dateTo],
    queryFn: async () => {
      const res = await api.get(`/reports/remittance-audit?dateFrom=${dateFrom}&dateTo=${dateTo}`);
      return res.data?.data;
    },
    refetchInterval: 30_000,
  });

  // 3. Recent Orders Query for live activity feed
  const { data: recentOrders } = useQuery({
    queryKey: ["orders", "recent"],
    queryFn: async () => {
      const res = await api.get("/orders?limit=6");
      return res.data?.data || [];
    },
    refetchInterval: 30_000,
  });

  // 4. Recent MFS Receipts Query for live activity feed
  const { data: recentMfs } = useQuery({
    queryKey: ["mfs-transactions", "recent"],
    queryFn: async () => {
      const res = await api.get("/mfs/transactions?limit=3");
      return res.data?.data || [];
    },
    refetchInterval: 30_000,
  });

  // 5. Inventory Summary Query for 360-degree all-in-one view
  const { data: inventoryData } = useQuery({
    queryKey: ["inventory-overview"],
    queryFn: async () => {
      const res = await api.get("/products/variants?limit=4&stockStatus=LOW_STOCK");
      return {
        summary: res.data?.summary || { totalSkus: 0, healthyStock: 0, lowStock: 0, outOfStock: 0 },
        lowStockItems: res.data?.data || [],
      };
    },
    refetchInterval: 30_000,
  });

  const metrics = kpiPayload?.metrics || {
    totalOrders: 0,
    grossRevenue: 0,
    totalAdvanceCollected: 0,
    deliveredOrders: 0,
    rtoReturnedOrders: 0,
    cancelledOrders: 0,
    rtoRatePercent: 0,
    deliverySuccessRatePercent: 0,
  };

  const auditSummary = remitData?.summary || {
    unreconciledCount: remitData?.unreconciledCount ?? 0,
    totalDiscrepancyAmount: remitData?.totalDiscrepancyAmount ?? 0,
  };
  const todayRevenue = (kpiPayload?.timeSeries || []).find((t: any) =>
    typeof t.bucketStart === "string" && t.bucketStart.slice(0, 10) === new Date().toISOString().slice(0, 10)
  )?.grossRevenue;

  // Real time-series from backend aggregates (no fabrication)
  const waveChartData = (kpiPayload?.timeSeries || []).map((t: any) => ({
    name: t.bucketLabel,
    revenue: t.grossRevenue,
    volume: t.totalOrders,
  }));

  // Real channel breakdown from backend aggregates
  const channelMeta: Record<string, { label: string; color: string }> = {
    FACEBOOK_CHAT: { label: "Messenger", color: "#0084ff" },
    WHATSAPP: { label: "WhatsApp", color: "#25d366" },
    WEB: { label: "Web Store", color: "#2563eb" },
    POS_OFFLINE: { label: "POS Counter", color: "#6366f1" },
    MANUAL: { label: "Manual", color: "#94a3b8" },
  };
  const channelData = (kpiPayload?.channelBreakdown || []).map((c: any) => {
    const meta = channelMeta[c.channel] || { label: c.channel, color: "#64748b" };
    return { channel: meta.label, count: c.totalOrders, color: meta.color };
  });

  return (
    <div className="space-y-6 max-w-[1600px] mx-auto">
      {/* Welcome Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">Automate Your Business</h1>
            <span
              className="px-2.5 py-0.5 rounded-full text-[10px] font-bold flex items-center gap-1 shadow-sm"
              style={{ backgroundColor: colorScheme.light, color: colorScheme.primary }}
            >
              <Sparkles className="w-3 h-3" />
              <span>Smart F-Commerce</span>
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Real-time omnichannel sales performance, instant courier dispatch, and automated MFS audit
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/dashboard/orders"
            className="px-4 py-2 text-white text-xs font-bold rounded-full shadow-md flex items-center gap-1.5 transition transform active:scale-95"
            style={{ background: colorScheme.gradient }}
          >
            <span>Manage Orders</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* Courier Remittance Warning Banner if discrepancies exist */}
      {remitData && auditSummary.unreconciledCount > 0 && (
        <div className="p-4 bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200/80 rounded-2xl flex items-center justify-between shadow-sm">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-amber-500/10 rounded-xl text-amber-700">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs font-bold text-amber-900">
                Courier Remittance Discrepancy Flagged
              </div>
              <div className="text-[11px] text-amber-700 font-medium">
                {auditSummary.unreconciledCount} parcel(s) have payout shortfalls totaling ৳
                {Math.abs(auditSummary.totalDiscrepancyAmount).toLocaleString()} BDT.
              </div>
            </div>
          </div>
          <Link
            href="/dashboard/analytics"
            className="px-3.5 py-1.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-full shadow-sm transition"
          >
            Audit Payouts
          </Link>
        </div>
      )}

      {/* Tier 2 Tablet & Desktop Gradient Hero Card in iPhone 17 Pro Orange Accent */}
      <div
        className="text-white rounded-3xl p-6 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-6 relative overflow-hidden"
        style={{ background: colorScheme.gradient }}
      >
        <div className="space-y-1.5 z-10">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-white/20 backdrop-blur-md text-white uppercase tracking-wider">
              Gross Revenue (30 Days)
            </span>
            <span className="w-2 h-2 rounded-full bg-emerald-300 animate-pulse" />
          </div>
          <div className="text-3xl md:text-4xl font-black tracking-tight font-sans">
            ৳{kpiLoading ? "..." : metrics.grossRevenue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} BDT
          </div>
          <p className="text-xs text-white/90 max-w-md">
            {todayRevenue !== undefined ? `Today's gross: ৳${Number(todayRevenue).toLocaleString()} BDT. ` : ""}
            {metrics.totalOrders} total orders processed across Messenger, WhatsApp, POS & Web in the last 30 days.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 z-10">
          <Link
            href="/dashboard/couriers"
            className="px-4 py-2 bg-white hover:bg-slate-50 rounded-full text-xs font-black shadow-md transition flex items-center gap-1.5"
            style={{ color: colorScheme.primary }}
          >
            <Truck className="w-3.5 h-3.5" />
            <span>Dispatch Queue</span>
          </Link>
          <Link
            href="/dashboard/mfs"
            className="px-4 py-2 bg-white/10 hover:bg-white/20 text-white border border-white/20 rounded-full text-xs font-bold transition flex items-center gap-1.5 backdrop-blur-sm"
          >
            <CreditCard className="w-3.5 h-3.5" />
            <span>MFS Reconcile</span>
          </Link>
          <Link
            href="/dashboard/inventory"
            className="px-4 py-2 bg-white/10 hover:bg-white/20 text-white border border-white/20 rounded-full text-xs font-bold transition flex items-center gap-1.5 backdrop-blur-sm"
          >
            <Package className="w-3.5 h-3.5" />
            <span>Stock Control</span>
          </Link>
        </div>

        {/* Ambient background glow */}
        <div className="absolute -right-10 -bottom-10 w-60 h-60 bg-white/10 rounded-full blur-3xl pointer-events-none" />
      </div>

      {/* 3-Column Ergonomic Operations Grid (Reference Laptop Presentation) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left & Center Main Column (8 cols) */}
        <div className="lg:col-span-8 space-y-6">
          {/* Hero Curved Wave AreaChart Card */}
          <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm relative overflow-hidden">
            {/* Header */}
            <div className="flex items-center justify-between mb-4">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Sales Trajectory & Growth
                </div>
                <div className="text-3xl font-black text-slate-900 dark:text-white mt-1">
                  ৳{kpiLoading ? "..." : metrics.grossRevenue.toLocaleString()}
                  <span className="text-xs font-medium text-slate-400 ml-1.5 font-sans">Gross BDT</span>
                </div>
              </div>

              {/* Floating Pill Highlights (Reference Artwork Style) */}
              <div className="flex items-center gap-2">
                <span className="px-3 py-1 bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200/60 dark:border-rose-900/60 rounded-full text-xs font-bold">
                  ● RTO: {metrics.rtoRatePercent}%
                </span>
                <span
                  className="px-3 py-1 rounded-full text-xs font-bold border"
                  style={{ backgroundColor: colorScheme.light, color: colorScheme.primary, borderColor: colorScheme.ring }}
                >
                  ● Delivered: {metrics.deliverySuccessRatePercent}%
                </span>
              </div>
            </div>

            {/* Recharts Spline Wave Curve */}
            <div className="h-64 w-full pt-2">
              {waveChartData.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-slate-400 text-xs">
                  <p className="font-semibold text-slate-600">No sales data in this period</p>
                  <p className="mt-1">Orders created in the last 30 days will appear here.</p>
                </div>
              ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={waveChartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="waveGradient" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stopColor="#6366f1" stopOpacity={0.9} />
                      <stop offset="45%" stopColor="#8b5cf6" stopOpacity={0.85} />
                      <stop offset="100%" stopColor="#ec4899" stopOpacity={0.9} />
                    </linearGradient>
                    <linearGradient id="waveFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#6366f1" stopOpacity={0.25} />
                      <stop offset="100%" stopColor="#ec4899" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#ffffff",
                      borderRadius: "16px",
                      border: "1px solid #e2e8f0",
                      boxShadow: "0 10px 15px -3px rgba(0, 0, 0, 0.1)",
                      fontSize: "12px",
                      fontWeight: 600,
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="revenue"
                    stroke="url(#waveGradient)"
                    strokeWidth={4}
                    fillOpacity={1}
                    fill="url(#waveFill)"
                  />
                </AreaChart>
              </ResponsiveContainer>
              )}
            </div>
          </div>

          {/* Dual-Metric Stat Pillows (Reference Artwork Layout: 4 Cards) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {/* Stat Pillow 1: Advance Collection */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex items-center justify-between">
              <div>
                <div className="text-xs font-semibold text-slate-500 mb-1">Advance Collected</div>
                <div className="text-xl font-black text-slate-900 tracking-tight">
                  ৳{metrics.totalAdvanceCollected.toLocaleString()}
                </div>
                <div className="text-[10px] text-emerald-600 font-bold mt-1 flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" />
                  <span>bKash/Nagad Pre-Paid</span>
                </div>
              </div>
              <div className="h-11 w-11 rounded-2xl bg-pink-50 text-pink-600 flex items-center justify-center shrink-0">
                <CreditCard className="w-5 h-5" />
              </div>
            </div>

            {/* Stat Pillow 2: Order Volume */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex items-center justify-between">
              <div>
                <div className="text-xs font-semibold text-slate-500 mb-1">Total Orders</div>
                <div className="text-xl font-black text-slate-900 tracking-tight">
                  {metrics.totalOrders} <span className="text-xs font-medium text-slate-400">parcels</span>
                </div>
                <div className="text-[10px] text-blue-600 font-bold mt-1">
                  ⚡ {metrics.deliveredOrders} Delivered
                </div>
              </div>
              <div className="h-11 w-11 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                <Package className="w-5 h-5" />
              </div>
            </div>

            {/* Stat Pillow 3: Delivery Success Rate */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex items-center justify-between">
              <div>
                <div className="text-xs font-semibold text-slate-500 mb-1">Success Ratio</div>
                <div className="text-xl font-black text-slate-900 tracking-tight">
                  {metrics.deliverySuccessRatePercent}%
                </div>
                <div className="text-[10px] text-emerald-600 font-bold mt-1">
                  ✓ High fulfillment rate
                </div>
              </div>
              <div className="h-11 w-11 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                <Truck className="w-5 h-5" />
              </div>
            </div>

            {/* Stat Pillow 4: RTO Rate */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex items-center justify-between">
              <div>
                <div className="text-xs font-semibold text-slate-500 mb-1">RTO Return Rate</div>
                <div className="text-xl font-black text-slate-900 tracking-tight">
                  {metrics.rtoRatePercent}%
                </div>
                <div className={`text-[10px] font-bold mt-1 ${metrics.rtoRatePercent > 10 ? "text-rose-600" : "text-slate-500"}`}>
                  ● {metrics.rtoReturnedOrders} Returned Parcels
                </div>
              </div>
              <div className="h-11 w-11 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                <RotateCcw className="w-5 h-5" />
              </div>
            </div>
          </div>

          {/* Comparative Channel Distribution Card (Section 2.2 Spec) */}
          <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Omnichannel Order Acquisition
                </h3>
                <div className="text-base font-bold text-slate-900 mt-0.5">
                  Comparative Volume Across Sales Channels
                </div>
              </div>
              <span className="text-[10px] font-bold text-blue-700 bg-blue-50 border border-blue-200/60 px-3 py-1 rounded-full">
                Multi-Channel
              </span>
            </div>
            <div className="h-44 w-full">
              {channelData.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-slate-400 text-xs">
                  <p className="font-semibold text-slate-600">No channel data in this period</p>
                </div>
              ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={channelData} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="channel" tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#ffffff",
                      borderRadius: "12px",
                      border: "1px solid #e2e8f0",
                      fontSize: "12px",
                      fontWeight: 600,
                    }}
                  />
                  <Bar dataKey="count" radius={[8, 8, 0, 0]}>
                    {channelData.map((entry: any, index: number) => (
                      <Cell key={`cell-${entry.channel || index}`} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
              )}
            </div>
          </div>

          {/* Quick Module Navigation Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Link
              href="/dashboard/orders"
              className="p-5 bg-white rounded-2xl border border-slate-200/80 hover:border-blue-400 shadow-sm transition group"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-slate-800 group-hover:text-blue-600">
                  Orders & Risk
                </span>
                <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-blue-600 transition-transform group-hover:translate-x-0.5" />
              </div>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                Filter multi-channel orders, dispatch OTP verification SMS, or log CSR phone confirmation.
              </p>
            </Link>

            <Link
              href="/dashboard/couriers"
              className="p-5 bg-white rounded-2xl border border-slate-200/80 hover:border-blue-400 shadow-sm transition group"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-slate-800 group-hover:text-blue-600">
                  Courier Gateway
                </span>
                <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-blue-600 transition-transform group-hover:translate-x-0.5" />
              </div>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                Bulk book Steadfast/Pathao deliveries and print standard 4×6 inch thermal barcode labels.
              </p>
            </Link>

            <Link
              href="/dashboard/mfs"
              className="p-5 bg-white rounded-2xl border border-slate-200/80 hover:border-blue-400 shadow-sm transition group"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-slate-800 group-hover:text-blue-600">
                  MFS Reconciliation
                </span>
                <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-blue-600 transition-transform group-hover:translate-x-0.5" />
              </div>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                Automated bKash & Nagad TrxID auto-matcher with manual resolution inbox.
              </p>
            </Link>
          </div>
        </div>

        {/* Right Operations Feed Panel (4 cols - Reference 3rd Column) */}
        <div className="lg:col-span-4 space-y-6">
          {/* Operations Activity Feed Card */}
          <div className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                  Live Operations Feed
                </h3>
              </div>
              <span className="text-[10px] text-slate-400 font-medium">30s polling</span>
            </div>

            {/* Checklist / Status Bullets (as shown in reference artwork's right rail) */}
            <div className="space-y-3">
              {(recentOrders || []).slice(0, 5).map((order: any, idx: number) => {
                const orderId = order.id || order.Id || order.orderNumber || order.OrderNumber || `order-${idx}`;
                const orderNumber = order.orderNumber || order.OrderNumber || `ORD-${idx + 1}`;
                const customerName = order.customerName || order.CustomerName || "Customer";
                const customerPhone = order.customerPhone || order.CustomerPhone || "";
                const subtotal = Number(order.subtotal ?? order.Subtotal ?? 0);
                const deliveryFee = Number(order.deliveryFee ?? order.DeliveryFee ?? 0);
                const channel = order.channel || order.Channel || "DIRECT";
                const status = order.status || order.Status || "PENDING";
                const isConfirmed = status === "CONFIRMED";
                const isDelivered = status === "DELIVERED";
                const isPending = status === "PENDING";

                return (
                  <div
                    key={orderId}
                    className="p-3 rounded-xl bg-slate-50/70 hover:bg-slate-50 border border-slate-100 flex items-center justify-between transition"
                  >
                    <div className="space-y-0.5 truncate mr-2">
                      <div className="text-xs font-bold text-slate-800 font-mono truncate">
                        {orderNumber}
                      </div>
                      <div className="text-[10px] text-slate-500 truncate">
                        {customerName} {customerPhone ? `(${customerPhone})` : ""}
                      </div>
                      <div className="text-[10px] font-semibold text-slate-700">
                        ৳{(subtotal + deliveryFee).toLocaleString()} • {channel}
                      </div>
                    </div>

                    <span
                      className={`px-2 py-0.5 text-[10px] font-extrabold rounded-full shrink-0 ${
                        isDelivered
                          ? "bg-emerald-100 text-emerald-800"
                          : isConfirmed
                          ? "bg-blue-100 text-blue-800"
                          : isPending
                          ? "bg-amber-100 text-amber-800"
                          : "bg-slate-200 text-slate-700"
                      }`}
                    >
                      {status}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Quick Action Checklist */}
            <div className="pt-2 border-t border-slate-100 space-y-2">
              <div className="text-[11px] font-bold text-slate-700">Daily Operations Checklist</div>
              <div className="space-y-1.5 text-xs text-slate-600">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-blue-500" />
                  <span>Verify pending high-risk orders (&gt; 60 score)</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  <span>Bulk print Steadfast 4×6 thermal labels</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-orange-500" />
                  <span>Reconcile unmatched bKash SMS transactions</span>
                </div>
              </div>
            </div>

            {/* Live MFS Payment Receipts (Section 2.2 Spec) */}
            <div className="pt-3 border-t border-slate-100 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-700">MFS Inbound Stream</span>
                <span className="text-[10px] text-slate-400 font-mono">Live SMS</span>
              </div>
              <div className="space-y-2">
                {(recentMfs || []).slice(0, 3).map((tx: any, idx: number) => {
                  const txId = tx.id || tx.Id || tx.trxId || tx.TrxId || `mfs-${idx}`;
                  const gateway = tx.gateway || tx.Gateway || "MFS";
                  const trxId = tx.trxId || tx.TrxId || `TRX-${idx}`;
                  const senderPhone = tx.senderPhone || tx.SenderPhone || "";
                  const amount = Number(tx.amount ?? tx.Amount ?? 0);
                  const status = tx.status || tx.Status || "UNMATCHED";
                  const isBkash = gateway === "BKASH";
                  return (
                    <div
                      key={txId}
                      className="p-2.5 rounded-xl bg-slate-50 border border-slate-100/80 flex items-center justify-between text-xs"
                    >
                      <div className="space-y-0.5 truncate mr-2">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`px-1.5 py-0.2 rounded text-[9px] font-black ${
                              isBkash
                                ? "bg-pink-100 text-pink-700 border border-pink-200"
                                : "bg-orange-100 text-orange-700 border border-orange-200"
                            }`}
                          >
                            {gateway}
                          </span>
                          <span className="font-mono text-[11px] font-bold text-slate-800">{trxId}</span>
                        </div>
                        <div className="text-[10px] text-slate-400 font-mono">{senderPhone}</div>
                      </div>
                      <div className="text-right">
                        <div className="font-extrabold text-slate-900">৳{amount.toLocaleString()}</div>
                        <div className={`text-[9px] font-bold ${status === "CONFIRMED" || status === "MATCHED" ? "text-emerald-600" : "text-amber-600"}`}>
                          {status}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Live Inventory & Stock Health Card (Unified Sales + Orders + Inventory) */}
          <div className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-sm space-y-3">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Boxes className="w-4 h-4 text-blue-600" />
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                  Inventory &amp; Stock Health
                </h3>
              </div>
              <Link
                href="/dashboard/inventory"
                className="text-[10px] font-bold text-blue-600 hover:text-blue-700 flex items-center gap-0.5"
              >
                <span>Manage Stock</span>
                <ArrowRight className="w-3 h-3" />
              </Link>
            </div>

            {/* Quick Inventory Summary Counters */}
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                <div className="text-[10px] font-medium text-slate-500">Total SKUs</div>
                <div className="text-sm font-black text-slate-900 mt-0.5">
                  {inventoryData?.summary?.totalSkus ?? 0}
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-emerald-50/60 border border-emerald-100">
                <div className="text-[10px] font-medium text-emerald-700">Healthy</div>
                <div className="text-sm font-black text-emerald-800 mt-0.5">
                  {inventoryData?.summary?.healthyStock ?? 0}
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-amber-50/60 border border-amber-100">
                <div className="text-[10px] font-medium text-amber-700">Low Stock</div>
                <div className="text-sm font-black text-amber-800 mt-0.5">
                  {inventoryData?.summary?.lowStock ?? 0}
                </div>
              </div>
            </div>

            {/* Low Stock Items Alert List */}
            {(inventoryData?.lowStockItems || []).length > 0 ? (
              <div className="space-y-1.5 pt-1">
                <div className="text-[10px] font-bold text-amber-800 flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3 text-amber-600" />
                  <span>Items Needing Restock Soon:</span>
                </div>
                {/* Low Stock Items Alert List */}
                {((inventoryData?.lowStockItems || []) as any[]).slice(0, 3).map((item: any) => (
                  <div
                    key={item.id}
                    className="p-2 rounded-xl bg-amber-50/40 border border-amber-100 flex items-center justify-between text-xs"
                  >
                    <div className="truncate mr-2">
                      <div className="font-bold text-slate-800 text-[11px] truncate">{item.productTitle || item.sku}</div>
                      <div className="text-[9px] text-slate-500 font-mono">
                        SKU: {item.sku} {item.size ? `· Size ${item.size}` : ""}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-black font-mono">
                        {item.stockQuantity} left
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-3 rounded-xl bg-slate-50 text-center text-[11px] text-slate-500 font-medium">
                ✓ All inventory items are at healthy stock levels.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
