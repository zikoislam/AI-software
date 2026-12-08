"use client";

import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import {
  Truck,
  Printer,
  FileText,
  CheckCircle2,
  AlertCircle,
  Calendar,
  Layers,
  Sparkles,
  Download,
  Eye,
  RefreshCw,
  Box,
  Scale,
  ShieldCheck,
  ChevronDown,
  ExternalLink,
  PackageCheck,
  X,
} from "lucide-react";

type CourierName = "STEADFAST" | "PATHAO" | "REDX";

export default function CouriersPage() {
  const queryClient = useQueryClient();
  const [selectedCourier, setSelectedCourier] = useState<CourierName>("STEADFAST");
  const [parcelWeight, setParcelWeight] = useState<number>(0.5);
  const [selectedOrderIds, setSelectedOrderIds] = useState<string[]>([]);
  const [previewOrders, setPreviewOrders] = useState<any[] | null>(null);
  const [manifestViewOpen, setManifestViewOpen] = useState(false);
  const [isBulkDispatching, setIsBulkDispatching] = useState(false);
  const [dispatchProgress, setDispatchProgress] = useState<{ current: number; total: number } | null>(null);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
  const [notification, setNotification] = useState<{ type: "success" | "error"; message: string } | null>(null);

  const today = new Date().toISOString().split("T")[0];

  // Fetch orders (CONFIRMED awaiting dispatch)
  const {
    data: ordersData,
    isLoading: ordersLoading,
    refetch: refetchOrders,
  } = useQuery({
    queryKey: ["orders", "CONFIRMED"],
    queryFn: async () => {
      const res = await api.get("/orders?status=CONFIRMED&limit=50");
      return res.data?.data || [];
    },
    refetchInterval: 30_000,
  });

  // Fetch daily manifest summary
  const {
    data: manifestData,
    isLoading: manifestLoading,
    refetch: refetchManifest,
  } = useQuery({
    queryKey: ["manifest", today],
    queryFn: async () => {
      const res = await api.get(`/logistics/manifest?date=${today}&format=JSON`);
      return res.data?.data;
    },
    refetchInterval: 60_000,
  });

  const orders: any[] = ordersData || [];

  const showNotification = (type: "success" | "error", message: string) => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 6000);
  };

  // Single dispatch mutation
  const singleDispatchMutation = useMutation({
    mutationFn: async ({ orderId, courier }: { orderId: string; courier: CourierName }) => {
      const res = await api.post("/couriers/dispatch", {
        orderId,
        courierName: courier,
        weightKg: parcelWeight,
      });
      return res.data?.data;
    },
    onSuccess: (data) => {
      showNotification(
        "success",
        `Consignment #${data.consignmentId} booked with ${data.courierName}! Tracking code: ${data.trackingCode}`
      );
      queryClient.invalidateQueries({ queryKey: ["orders"] });
      refetchManifest();
      setSelectedOrderIds((prev) => prev.filter((id) => id !== data.orderId));
    },
    onError: (err: any) => {
      showNotification("error", `Dispatch failed: ${err.response?.data?.error?.message || err.message}`);
    },
  });

  // Bulk dispatch handler
  const handleBulkDispatch = async () => {
    if (selectedOrderIds.length === 0) return;
    const count = selectedOrderIds.length;
    if (!confirm(`Are you sure you want to book dispatch for ${count} order(s) with ${selectedCourier}?`)) {
      return;
    }

    setIsBulkDispatching(true);
    setDispatchProgress({ current: count, total: count });

    try {
      const res = await api.post("/couriers/dispatch/bulk", {
        orderIds: selectedOrderIds,
        courierName: selectedCourier,
        weightKg: parcelWeight,
      });

      const payload = res.data?.data;
      const succeeded = payload?.succeeded ?? 0;
      const failed = payload?.failed ?? 0;
      const failedIds: string[] = (payload?.results || [])
        .filter((r: any) => !r.success)
        .map((r: any) => r.orderId);

      setSelectedOrderIds(failedIds);
      queryClient.invalidateQueries({ queryKey: ["orders"] });
      refetchManifest();

      if (failed === 0) {
        showNotification("success", `Successfully booked all ${succeeded} orders with ${selectedCourier}!`);
      } else {
        showNotification(
          "error",
          `Bulk dispatch completed: ${succeeded} booked, ${failed} failed. Failing orders remain selected for retry.`
        );
      }
    } catch (err: any) {
      showNotification(
        "error",
        `Bulk dispatch request failed: ${err.response?.data?.error?.message || err.message}`
      );
    } finally {
      setIsBulkDispatching(false);
      setDispatchProgress(null);
    }
  };

  // Multi-select helpers
  const toggleSelectOrder = (id: string) => {
    setSelectedOrderIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (selectedOrderIds.length === orders.length && orders.length > 0) {
      setSelectedOrderIds([]);
    } else {
      setSelectedOrderIds(orders.map((o) => o.id));
    }
  };

  // Open Client-side HTML/CSS Thermal Preview
  const handleOpenThermalPreview = () => {
    if (selectedOrderIds.length === 0) {
      showNotification("error", "Please select at least one order to preview labels.");
      return;
    }
    const targetOrders = orders.filter((o) => selectedOrderIds.includes(o.id));
    setPreviewOrders(targetOrders);
  };

  // Server-Side Direct Thermal PDF Stream (Api-spec.md §3.6.2)
  const handleDownloadThermalPdf = async () => {
    if (selectedOrderIds.length === 0) {
      showNotification("error", "Please select at least one order to download labels.");
      return;
    }

    setIsDownloadingPdf(true);
    try {
      const res = await api.post(
        "/logistics/labels/bulk",
        {
          orderIds: selectedOrderIds,
        },
        {
          responseType: "blob",
        }
      );

      // Create download anchor from received PDF stream
      const blob = new Blob([res.data], { type: "application/pdf" });
      const blobUrl = window.URL.createObjectURL(blob);
      const downloadLink = document.createElement("a");
      downloadLink.href = blobUrl;
      downloadLink.download = `thermal_labels_${selectedCourier.toLowerCase()}_${today}.pdf`;
      document.body.appendChild(downloadLink);
      downloadLink.click();
      document.body.removeChild(downloadLink);
      window.URL.revokeObjectURL(blobUrl);

      showNotification("success", `4x6 Thermal PDF generated for ${selectedOrderIds.length} orders.`);
    } catch (err: any) {
      showNotification(
        "error",
        `Failed to generate thermal PDF: ${err.response?.data?.error?.message || err.message}`
      );
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  // Download Manifest JSON
  const handleDownloadManifest = () => {
    if (!manifestData) {
      showNotification("error", "Manifest data is currently empty.");
      return;
    }
    const jsonString = `data:text/json;charset=utf-8,${encodeURIComponent(
      JSON.stringify(manifestData, null, 2)
    )}`;
    const downloadAnchor = document.createElement("a");
    downloadAnchor.setAttribute("href", jsonString);
    downloadAnchor.setAttribute("download", `dispatch_manifest_${today}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  const courierStyles: Record<CourierName, { name: string; tagBg: string; activeBg: string; border: string }> = {
    STEADFAST: {
      name: "Steadfast Courier",
      tagBg: "bg-emerald-50 text-emerald-700 border-emerald-200",
      activeBg: "bg-emerald-600 text-white shadow-emerald-500/25",
      border: "border-emerald-200",
    },
    PATHAO: {
      name: "Pathao Logistics",
      tagBg: "bg-rose-50 text-rose-700 border-rose-200",
      activeBg: "bg-rose-600 text-white shadow-rose-500/25",
      border: "border-rose-200",
    },
    REDX: {
      name: "RedX Delivery",
      tagBg: "bg-amber-50 text-amber-700 border-amber-200",
      activeBg: "bg-amber-600 text-white shadow-amber-500/25",
      border: "border-amber-200",
    },
  };

  const totalDispatchedToday = manifestData?.totalParcels || 0;
  const courierSummaries = manifestData?.summary || {};

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Notification Toast */}
      {notification && (
        <div
          className={`p-4 rounded-2xl text-xs font-semibold flex items-center justify-between shadow-lg transition-all animate-in fade-in slide-in-from-top-2 no-print ${
            notification.type === "success"
              ? "bg-emerald-50 text-emerald-900 border border-emerald-200"
              : "bg-rose-50 text-rose-900 border border-rose-200"
          }`}
        >
          <div className="flex items-center gap-2.5">
            {notification.type === "success" ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
            )}
            <span>{notification.message}</span>
          </div>
          <button
            onClick={() => setNotification(null)}
            className="p-1 rounded-lg hover:bg-black/5 text-slate-500"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 no-print">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-blue-600 text-white rounded-xl shadow-md shadow-blue-500/20">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900 tracking-tight">
                Logistics & Couriers Gateway
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Bulk dispatch booking, daily handover manifests & 4×6 thermal shipping labels (Steadfast, Pathao, RedX)
              </p>
            </div>
          </div>
        </div>

        {/* Global Dispatch & Print Actions */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={handleOpenThermalPreview}
            disabled={selectedOrderIds.length === 0}
            className="px-4 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-bold rounded-full shadow-sm flex items-center gap-1.5 transition active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Eye className="w-4 h-4 text-blue-600" />
            <span>Thermal Preview ({selectedOrderIds.length})</span>
          </button>

          <button
            onClick={handleDownloadThermalPdf}
            disabled={selectedOrderIds.length === 0 || isDownloadingPdf}
            className="px-4 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white text-xs font-bold rounded-full shadow-md shadow-indigo-500/20 flex items-center gap-1.5 transition active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {isDownloadingPdf ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : (
              <Printer className="w-4 h-4" />
            )}
            <span>Download 4x6 PDF ({selectedOrderIds.length})</span>
          </button>

          <button
            onClick={handleBulkDispatch}
            disabled={selectedOrderIds.length === 0 || isBulkDispatching}
            className="px-5 py-2 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-500 hover:to-blue-600 text-white text-xs font-bold rounded-full shadow-md shadow-blue-500/25 flex items-center gap-1.5 transition active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {isBulkDispatching ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>
                  Booking ({dispatchProgress?.current}/{dispatchProgress?.total})...
                </span>
              </>
            ) : (
              <>
                <PackageCheck className="w-4 h-4" />
                <span>Book Dispatch ({selectedOrderIds.length})</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Gateway Control Panel & Manifest Overview Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 no-print">
        {/* Carrier Gateway & Preset Weight Selector */}
        <div className="lg:col-span-2 bg-white rounded-3xl p-5 border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.02)] space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                Active Courier Partner
              </span>
              <p className="text-[11px] text-slate-400">
                Selected partner will receive dispatch booking payloads
              </p>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-emerald-600 font-semibold bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200/60">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>Courier APIs Online</span>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            {(["STEADFAST", "PATHAO", "REDX"] as const).map((courier) => {
              const isSelected = selectedCourier === courier;
              const cfg = courierStyles[courier];
              return (
                <button
                  key={courier}
                  onClick={() => setSelectedCourier(courier)}
                  className={`p-3.5 rounded-2xl border text-left transition active:scale-95 flex flex-col justify-between h-20 ${
                    isSelected
                      ? `${cfg.activeBg} border-transparent shadow-lg`
                      : "bg-slate-50/70 border-slate-200/70 hover:bg-slate-100/80 text-slate-700"
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <span className="text-xs font-extrabold tracking-tight">
                      {courier}
                    </span>
                    {isSelected && <CheckCircle2 className="w-4 h-4 text-white" />}
                  </div>
                  <span
                    className={`text-[10px] font-semibold ${
                      isSelected ? "text-white/80" : "text-slate-400"
                    }`}
                  >
                    {cfg.name}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between pt-1 text-xs gap-3">
            <div className="flex items-center gap-2 text-slate-600">
              <Scale className="w-4 h-4 text-slate-400" />
              <span className="font-semibold">Default Weight:</span>
              <div className="flex items-center gap-1">
                {[0.5, 1.0, 2.0].map((wt) => (
                  <button
                    key={wt}
                    onClick={() => setParcelWeight(wt)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
                      parcelWeight === wt
                        ? "bg-slate-900 text-white"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    {wt} kg
                  </button>
                ))}
              </div>
            </div>

            <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-blue-500" />
              <span>
                Today&apos;s Dispatch Cycle: <strong>{today}</strong>
              </span>
            </div>
          </div>
        </div>

        {/* Handover Manifest Summary Card */}
        <div className="bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-950 text-white rounded-3xl p-5 shadow-xl flex flex-col justify-between relative overflow-hidden">
          <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/10 rounded-full blur-2xl pointer-events-none" />

          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-blue-400" />
                <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                  Daily Handover Manifest
                </span>
              </div>
              <span className="text-[10px] font-mono bg-blue-500/20 text-blue-300 px-2 py-0.5 rounded-full border border-blue-400/30">
                {today}
              </span>
            </div>

            <div className="mt-2">
              <div className="text-2xl font-black tracking-tight text-white">
                {totalDispatchedToday} <span className="text-xs font-semibold text-slate-400">Parcels Handed Over</span>
              </div>
              <p className="text-[11px] text-slate-400 mt-1">
                Grouped by courier partner for physical driver collection
              </p>
            </div>

            {/* Courier Manifest Breakdown */}
            <div className="mt-4 space-y-1.5">
              {(["STEADFAST", "PATHAO", "REDX"] as const).map((cr) => {
                const info = courierSummaries[cr];
                const count = info?.count || 0;
                const totalCod = info?.totalCod || 0;
                return (
                  <div
                    key={cr}
                    className="flex items-center justify-between text-[11px] bg-white/5 px-2.5 py-1.5 rounded-xl border border-white/5"
                  >
                    <span className="font-semibold text-slate-300">{cr}</span>
                    <span className="text-slate-400">
                      <strong className="text-white font-mono">{count}</strong> parcels • ৳
                      {totalCod.toLocaleString()} COD
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-5 pt-3 border-t border-white/10 flex items-center justify-between gap-2">
            <button
              onClick={() => setManifestViewOpen(true)}
              className="text-xs text-blue-300 hover:text-white font-semibold flex items-center gap-1 transition"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Inspect Manifest</span>
            </button>

            <button
              onClick={handleDownloadManifest}
              className="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-full text-xs font-bold flex items-center gap-1.5 shadow-md shadow-blue-500/30 transition active:scale-95"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download JSON</span>
            </button>
          </div>
        </div>
      </div>

      {/* Confirmed Orders Ready for Dispatch Table */}
      <div className="bg-white rounded-3xl border border-slate-100 shadow-[0_4px_25px_rgba(0,0,0,0.03)] overflow-hidden no-print">
        <div className="p-5 border-b border-slate-100 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 bg-blue-50 text-blue-600 rounded-lg">
              <Box className="w-4 h-4" />
            </div>
            <div>
              <span className="text-xs font-bold text-slate-800">
                Orders Awaiting Courier Booking
              </span>
              <span className="text-xs text-slate-400 ml-2">
                ({orders.length} confirmed orders in queue)
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => refetchOrders()}
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/60 transition"
              title="Refresh queue"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
            <span className="text-xs font-semibold text-slate-500 bg-white px-3 py-1 rounded-full border border-slate-200">
              Selected: <strong className="text-blue-600">{selectedOrderIds.length}</strong> / {orders.length}
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50/70 border-b border-slate-100 text-slate-400 font-semibold uppercase tracking-wider text-[11px]">
                <th className="py-3.5 px-5 w-12 text-center">
                  <input
                    type="checkbox"
                    className="rounded text-blue-600 focus:ring-blue-500 w-4 h-4 cursor-pointer"
                    checked={selectedOrderIds.length > 0 && selectedOrderIds.length === orders.length}
                    onChange={toggleSelectAll}
                  />
                </th>
                <th className="py-3.5 px-4">Order # & Channel</th>
                <th className="py-3.5 px-4">Recipient Customer</th>
                <th className="py-3.5 px-4">Destination Address</th>
                <th className="py-3.5 px-4">COD to Collect</th>
                <th className="py-3.5 px-4">Courier Status</th>
                <th className="py-3.5 px-5 text-right">Instant Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {ordersLoading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    <div className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                    <span>Loading dispatch orders...</span>
                  </td>
                </tr>
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2 opacity-80" />
                    <p className="font-semibold text-slate-700">All Confirmed Orders Dispatched</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      No orders are currently waiting for courier booking.
                    </p>
                  </td>
                </tr>
              ) : (
                orders.map((order: any) => {
                  const isSelected = selectedOrderIds.includes(order.id);
                  const channel = order.sourceChannel || order.channel || "WEB";
                  const channelColors: Record<string, string> = {
                    MESSENGER: "bg-blue-50 text-blue-600 border-blue-200",
                    WHATSAPP: "bg-emerald-50 text-emerald-700 border-emerald-200",
                    POS: "bg-amber-50 text-amber-700 border-amber-200",
                    WEB: "bg-slate-100 text-slate-700 border-slate-200",
                  };

                  return (
                    <tr
                      key={order.id}
                      className={`hover:bg-slate-50/80 transition ${
                        isSelected ? "bg-blue-50/30" : ""
                      }`}
                    >
                      <td className="py-3.5 px-5 text-center">
                        <input
                          type="checkbox"
                          className="rounded text-blue-600 focus:ring-blue-500 w-4 h-4 cursor-pointer"
                          checked={isSelected}
                          onChange={() => toggleSelectOrder(order.id)}
                        />
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-mono font-bold text-slate-900">
                          {order.orderNumber}
                        </div>
                        <span
                          className={`inline-block px-2 py-0.2 rounded-full text-[9px] font-bold border mt-0.5 ${
                            channelColors[channel] || channelColors.WEB
                          }`}
                        >
                          {channel}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-800">
                          {order.customerName}
                        </div>
                        <div className="text-[11px] font-mono text-slate-400">
                          {order.customerPhone}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 max-w-xs">
                        <div className="text-slate-700 font-medium truncate">
                          {order.deliveryAddress || "N/A"}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {order.thana ? `${order.thana}, ` : ""}
                          {order.district || "Dhaka"}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="font-extrabold text-slate-900 font-mono text-sm">
                          ৳{order.codAmount?.toLocaleString()}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                          {order.status || "CONFIRMED"}
                        </span>
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        <button
                          onClick={() =>
                            singleDispatchMutation.mutate({
                              orderId: order.id,
                              courier: selectedCourier,
                            })
                          }
                          disabled={singleDispatchMutation.isPending}
                          className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-full font-bold text-xs shadow-sm shadow-blue-500/20 transition active:scale-95 inline-flex items-center gap-1.5"
                        >
                          <Truck className="w-3.5 h-3.5" />
                          <span>Dispatch {selectedCourier}</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 4×6 Inch Thermal Shipping Label Print Preview Modal (Client-side HTML/CSS) */}
      {previewOrders && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-4xl w-full p-6 shadow-2xl border border-slate-100 space-y-6 my-8 max-h-[90vh] flex flex-col">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 no-print shrink-0">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Printer className="w-5 h-5 text-blue-600" />
                  <span>4×6 Inch Thermal Shipping Label Print Engine</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  100mm × 150mm (288pt × 432pt) standard layout with high-contrast simulated Code-128 barcodes
                </p>
              </div>
              <button
                onClick={() => setPreviewOrders(null)}
                className="p-1.5 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scrollable Label Cards Preview (Screen Grid) */}
            <div className="flex-1 overflow-y-auto space-y-6 pr-2 no-print">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 justify-items-center">
                {previewOrders.map((order: any, idx: number) => {
                  const trackingCode = `TRK-${selectedCourier.slice(0, 3)}-${order.orderNumber?.replace(/[^0-9]/g, "") || "982341"}`;

                  return (
                    <div
                      key={order.id || idx}
                      className="w-[320px] sm:w-[360px] bg-white border-2 border-dashed border-slate-300 rounded-2xl p-5 shadow-sm space-y-3 font-sans text-xs text-slate-800"
                    >
                      {/* Carrier & Thermal Label Badge */}
                      <div className="flex items-center justify-between border-b-2 border-slate-900 pb-2">
                        <span className="font-black text-sm uppercase tracking-wider text-slate-950">
                          {selectedCourier} EXPRESS
                        </span>
                        <span className="text-[10px] bg-slate-900 text-white px-2 py-0.5 rounded font-mono font-bold">
                          4×6 THERMAL
                        </span>
                      </div>

                      {/* Merchant Header */}
                      <div className="bg-slate-50 p-2 rounded-lg border border-slate-200 text-[11px] leading-tight">
                        <div className="font-extrabold text-slate-900">DEMO FASHION HOUSE</div>
                        <div className="text-slate-500">House 12, Road 5, Dhanmondi, Dhaka</div>
                        <div className="text-slate-600 font-mono">Contact: +880 1700-000000</div>
                      </div>

                      {/* Recipient Details */}
                      <div className="space-y-1 text-slate-900">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Deliver To:
                        </div>
                        <div className="font-black text-sm text-slate-950">
                          {order.customerName}
                        </div>
                        <div className="font-mono font-bold text-xs text-blue-600">
                          {order.customerPhone}
                        </div>
                        <div className="text-xs text-slate-700 leading-snug">
                          {order.deliveryAddress || "Dhaka, Bangladesh"}
                        </div>
                        <div className="text-[11px] font-bold text-slate-600">
                          Thana: {order.thana || "Dhanmondi"} | District: {order.district || "Dhaka"}
                        </div>
                      </div>

                      {/* COD Collection Box */}
                      <div className="p-3 bg-slate-950 text-white rounded-xl text-center space-y-0.5 border border-slate-900">
                        <div className="text-[10px] font-bold tracking-widest uppercase text-slate-300">
                          Cash On Delivery (COD)
                        </div>
                        <div className="text-xl font-black font-mono tracking-tight text-white">
                          ৳{order.codAmount?.toLocaleString()} BDT
                        </div>
                      </div>

                      {/* Barcode Block (Code-128 Simulation) */}
                      <div className="text-center pt-2 space-y-1">
                        <div className="h-10 w-full flex items-center justify-center gap-[2px] bg-slate-50 py-1 border border-slate-200 rounded">
                          {[1, 3, 2, 4, 1, 2, 3, 1, 4, 2, 1, 3, 2, 4, 1, 3, 2, 1, 4, 2, 3, 1].map(
                            (w, i) => (
                              <div
                                key={i}
                                className={`h-full bg-slate-950`}
                                style={{ width: `${w * 2}px` }}
                              />
                            )
                          )}
                        </div>
                        <div className="font-mono font-bold text-xs tracking-wider text-slate-950">
                          *{trackingCode}*
                        </div>
                        <div className="text-[10px] text-slate-500 font-mono">
                          Order: {order.orderNumber} • Weight: {parcelWeight}kg
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Modal Footer */}
            <div className="border-t border-slate-100 pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print shrink-0">
              <span className="text-xs text-slate-500">
                Ready to print <strong>{previewOrders.length}</strong> thermal label(s) via standard browser print dialog.
              </span>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setPreviewOrders(null)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-full text-xs font-bold transition"
                >
                  Close
                </button>
                <button
                  onClick={() => window.print()}
                  className="px-5 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-full text-xs font-bold shadow-md shadow-blue-500/25 active:scale-95 transition flex items-center gap-2"
                >
                  <Printer className="w-4 h-4" />
                  <span>Print Thermal Labels (window.print)</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PRINT-ONLY CONTAINER (4×6 INCH PER PAGE) */}
      {previewOrders && (
        <div className="print-only">
          {previewOrders.map((order: any, idx: number) => {
            const trackingCode = `TRK-${selectedCourier.slice(0, 3)}-${order.orderNumber?.replace(/[^0-9]/g, "") || "982341"}`;

            return (
              <div
                key={order.id || idx}
                className="thermal-card-page p-6 bg-white font-sans text-xs text-black border-2 border-black flex flex-col justify-between"
                style={{ width: "4in", height: "6in", boxSizing: "border-box" }}
              >
                {/* Header */}
                <div>
                  <div className="flex items-center justify-between border-b-2 border-black pb-2 mb-2">
                    <span className="font-black text-base uppercase tracking-wider">
                      {selectedCourier} EXPRESS
                    </span>
                    <span className="text-xs border border-black px-2 py-0.5 font-mono font-bold">
                      4×6 THERMAL
                    </span>
                  </div>

                  {/* Merchant Details */}
                  <div className="border border-black p-2 mb-3 text-[11px] leading-tight">
                    <div className="font-extrabold">DEMO FASHION HOUSE</div>
                    <div>House 12, Road 5, Dhanmondi, Dhaka</div>
                    <div className="font-mono">Contact: +880 1700-000000</div>
                  </div>

                  {/* Recipient Details */}
                  <div className="space-y-1 mb-3">
                    <div className="text-[10px] font-bold uppercase tracking-wider">DELIVER TO:</div>
                    <div className="font-black text-sm">{order.customerName}</div>
                    <div className="font-mono font-bold text-xs">{order.customerPhone}</div>
                    <div className="text-xs leading-snug">{order.deliveryAddress || "Dhaka, Bangladesh"}</div>
                    <div className="text-[11px] font-bold">
                      Thana: {order.thana || "Dhanmondi"} | District: {order.district || "Dhaka"}
                    </div>
                  </div>
                </div>

                {/* COD & Barcode Footer */}
                <div>
                  <div className="p-3 bg-black text-white text-center mb-3">
                    <div className="text-[10px] font-bold tracking-widest uppercase">
                      CASH ON DELIVERY (COD)
                    </div>
                    <div className="text-xl font-black font-mono tracking-tight">
                      BDT ৳{order.codAmount?.toLocaleString()}
                    </div>
                  </div>

                  {/* Simulated Code-128 Barcode */}
                  <div className="text-center pt-1 space-y-1">
                    <div className="h-10 w-full flex items-center justify-center gap-[2px] border border-black py-1">
                      {[1, 3, 2, 4, 1, 2, 3, 1, 4, 2, 1, 3, 2, 4, 1, 3, 2, 1, 4, 2, 3, 1].map(
                        (w, i) => (
                          <div
                            key={i}
                            className="h-full bg-black"
                            style={{ width: `${w * 2}px` }}
                          />
                        )
                      )}
                    </div>
                    <div className="font-mono font-bold text-sm tracking-wider">
                      *{trackingCode}*
                    </div>
                    <div className="text-[10px] font-mono">
                      Ref: {order.orderNumber} • Weight: {parcelWeight}kg
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Manifest Inspection Modal */}
      {manifestViewOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in no-print">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 shadow-2xl border border-slate-100 space-y-4 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <FileText className="w-4 h-4 text-blue-600" />
                  <span>Handover Manifest Details ({today})</span>
                </h3>
                <p className="text-xs text-slate-400">
                  Total Dispatched Parcels: <strong>{totalDispatchedToday}</strong>
                </p>
              </div>
              <button
                onClick={() => setManifestViewOpen(false)}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-400"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-4">
              {Object.keys(courierSummaries).length === 0 ? (
                <div className="py-8 text-center text-slate-400 text-xs">
                  No parcels dispatched yet today.
                </div>
              ) : (
                Object.entries(courierSummaries).map(([courierName, data]: [string, any]) => (
                  <div
                    key={courierName}
                    className="border border-slate-200 rounded-2xl p-4 bg-slate-50/50 space-y-2.5"
                  >
                    <div className="flex items-center justify-between border-b border-slate-200/60 pb-2">
                      <span className="font-bold text-xs text-slate-900">{courierName}</span>
                      <span className="text-xs font-semibold text-slate-600">
                        {data.count} parcels • Total COD: ৳{data.totalCod?.toLocaleString()}
                      </span>
                    </div>

                    <div className="space-y-1.5 max-h-40 overflow-y-auto">
                      {data.parcels?.map((p: any, idx: number) => (
                        <div
                          key={idx}
                          className="bg-white p-2 rounded-xl border border-slate-100 text-[11px] flex items-center justify-between"
                        >
                          <div>
                            <span className="font-mono font-bold text-slate-900">{p.OrderNumber}</span>
                            <span className="text-slate-400 ml-2">({p.CustomerName})</span>
                          </div>
                          <div className="font-mono font-semibold text-blue-600">
                            {p.TrackingCode || p.ConsignmentId}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
              <button
                onClick={handleDownloadManifest}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-full text-xs font-bold flex items-center gap-1.5 shadow-md shadow-blue-500/20 transition active:scale-95"
              >
                <Download className="w-4 h-4" />
                <span>Export Manifest JSON</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
