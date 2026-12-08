"use client";

import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { Pagination } from "@/components/pagination";
import { LoadingState, EmptyState, ErrorState } from "@/components/states";
import {
  CreditCard,
  Link as LinkIcon,
  CheckCircle2,
  Clock,
  X,
  Search,
  Smartphone,
  ShieldCheck,
  Copy,
  Check,
  AlertCircle,
  Filter,
  ArrowRight,
  TrendingUp,
  RefreshCw,
  ExternalLink,
  DollarSign,
} from "lucide-react";

export default function MfsReconciliationPage() {
  const queryClient = useQueryClient();
  const [gatewayFilter, setGatewayFilter] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("UNMATCHED");
  const [searchInput, setSearchInput] = useState<string>("");
  const [page, setPage] = useState(1);
  const [selectedTx, setSelectedTx] = useState<any | null>(null);
  const [targetOrderId, setTargetOrderId] = useState<string>("");
  const [selectedOrderCandidate, setSelectedOrderCandidate] = useState<any | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [notification, setNotification] = useState<{ type: "success" | "error"; message: string } | null>(null);

  const debouncedSearch = useDebouncedValue(searchInput, 350);

  React.useEffect(() => {
    setPage(1);
  }, [debouncedSearch]);

  // MFS Transactions Query (30s polling) — server-side paging + search
  const {
    data: transactionsData,
    isLoading: isTxLoading,
    isError: isTxError,
    error: txError,
    dataUpdatedAt,
    refetch: refetchTx,
  } = useQuery({
    queryKey: ["mfs-transactions", statusFilter, gatewayFilter, debouncedSearch, page],
    queryFn: async () => {
      const params: any = { page, limit: 20 };
      if (statusFilter !== "ALL") params.status = statusFilter;
      if (gatewayFilter !== "ALL") params.gateway = gatewayFilter;
      if (debouncedSearch.trim()) params.search = debouncedSearch.trim();
      const res = await api.get("/mfs/transactions", { params });
      return {
        items: res.data?.data || [],
        pagination: res.data?.pagination || { page, limit: 20, total: 0, totalPages: 0 },
      };
    },
    refetchInterval: 30_000,
  });

  // Query pending orders to auto-suggest candidates inside the Link Modal
  const { data: candidateOrdersData, isLoading: isOrdersLoading } = useQuery({
    queryKey: ["orders", "pending-candidates", selectedTx?.senderPhone],
    queryFn: async () => {
      if (!selectedTx?.senderPhone) return [];
      const res = await api.get(`/orders?search=${encodeURIComponent(selectedTx.senderPhone)}&limit=10`);
      return res.data?.data || [];
    },
    enabled: !!selectedTx,
  });

  const showNotification = (type: "success" | "error", message: string) => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 5000);
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Manual Match Mutation
  const matchMutation = useMutation({
    mutationFn: async () => {
      const txId = selectedTx.id || selectedTx.Id;
      const res = await api.post("/mfs/match", {
        transactionId: txId,
        orderId: targetOrderId,
      });
      return res.data;
    },
    onSuccess: () => {
      showNotification(
        "success",
        `Successfully matched TrxID '${selectedTx.trxId || selectedTx.TrxId}' to Order!`
      );
      setSelectedTx(null);
      setTargetOrderId("");
      setSelectedOrderCandidate(null);
      queryClient.invalidateQueries({ queryKey: ["mfs-transactions"] });
      queryClient.invalidateQueries({ queryKey: ["orders"] });
    },
    onError: (err: any) => {
      showNotification(
        "error",
        `Reconciliation failed: ${err.response?.data?.error?.message || err.message}`
      );
    },
  });

  const rawTxList: any[] = transactionsData?.items || [];
  const pagination = transactionsData?.pagination || { page: 1, limit: 20, total: 0, totalPages: 0 };
  const txList = rawTxList; // search is server-side now

  // Page-scoped financial stats (server-side pagination returns a slice)
  const totalVolume = rawTxList.reduce((acc, t) => acc + parseFloat(t.amount || t.Amount || 0), 0);
  const unmatchedList = rawTxList.filter((t) => (t.status || t.Status) === "UNMATCHED");
  const matchedList = rawTxList.filter((t) => (t.status || t.Status) === "MATCHED");
  const bkashCount = rawTxList.filter((t) => (t.gateway || t.Gateway) === "BKASH").length;
  const nagadCount = rawTxList.filter((t) => (t.gateway || t.Gateway) === "NAGAD").length;

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Toast Notification */}
      {notification && (
        <div
          className={`p-4 rounded-2xl text-xs font-semibold flex items-center justify-between shadow-lg transition-all animate-in fade-in slide-in-from-top-2 ${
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

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-gradient-to-tr from-pink-600 to-orange-500 text-white rounded-xl shadow-md shadow-pink-500/20">
              <CreditCard className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900 tracking-tight">
                MFS Payment Reconciliation Inbox
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Autonomous bKash & Nagad SMS webhook ingest, fee audit & manual TrxID matcher
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-100 text-slate-600 text-[11px] font-semibold border border-slate-200">
            <Clock className="w-3.5 h-3.5 text-emerald-500" />
            <span>Polled: {dataUpdatedAt ? new Date(dataUpdatedAt).toLocaleTimeString() : "Just now"}</span>
          </div>

          <button
            onClick={() => refetchTx()}
            className="p-2 rounded-full bg-white hover:bg-slate-100 border border-slate-200 text-slate-600 shadow-sm transition active:scale-95"
            title="Refresh Inbound Feed"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Dual Metric Pillows (Section 2 Visual Spec) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Inbound Trx & Volume */}
        <div className="bg-white rounded-3xl p-5 border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.02)] flex items-center justify-between">
          <div>
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              Total Inbound Flow
            </span>
            <div className="text-2xl font-black text-slate-900 mt-1">
              ৳{totalVolume.toLocaleString()}
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              {pagination.total} total • showing page {pagination.page}/{Math.max(pagination.totalPages, 1)} (page-scoped volume)
            </div>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-blue-50 flex items-center justify-center text-blue-600 shrink-0 shadow-inner">
            <TrendingUp className="w-6 h-6" />
          </div>
        </div>

        {/* Unmatched / Needs Attention */}
        <div className="bg-white rounded-3xl p-5 border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.02)] flex items-center justify-between">
          <div>
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              Unmatched (Action Req.)
            </span>
            <div className="text-2xl font-black text-amber-600 mt-1">
              {unmatchedList.length}
            </div>
            <div className="text-[11px] text-amber-600/80 font-medium mt-0.5">
              Pending manual order link
            </div>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-amber-50 flex items-center justify-center text-amber-600 shrink-0 shadow-inner">
            <LinkIcon className="w-6 h-6" />
          </div>
        </div>

        {/* Autonomous Matches */}
        <div className="bg-white rounded-3xl p-5 border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.02)] flex items-center justify-between">
          <div>
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              Reconciled Matches
            </span>
            <div className="text-2xl font-black text-emerald-600 mt-1">
              {matchedList.length}
            </div>
            <div className="text-[11px] text-emerald-600/80 font-medium mt-0.5">
              Phone & amount verified
            </div>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 flex items-center justify-center text-emerald-600 shrink-0 shadow-inner">
            <ShieldCheck className="w-6 h-6" />
          </div>
        </div>

        {/* Gateway Volume Distribution */}
        <div className="bg-white rounded-3xl p-5 border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.02)] flex items-center justify-between">
          <div>
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              Gateway Breakdown
            </span>
            <div className="text-sm font-bold text-slate-800 mt-1.5 flex items-center gap-2">
              <span className="px-2 py-0.5 rounded-full bg-pink-50 text-pink-700 text-xs font-mono font-bold">
                bKash: {bkashCount}
              </span>
              <span className="px-2 py-0.5 rounded-full bg-orange-50 text-orange-700 text-xs font-mono font-bold">
                Nagad: {nagadCount}
              </span>
            </div>
            <div className="text-[11px] text-slate-400 mt-1">
              Active live parser webhooks
            </div>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-purple-50 flex items-center justify-center text-purple-600 shrink-0 shadow-inner">
            <Smartphone className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-3xl border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.02)] flex flex-wrap items-center justify-between gap-4">
        {/* Status Filter Pills */}
        <div className="flex items-center gap-1.5">
          <span className="text-xs font-semibold text-slate-400 mr-1.5">Status:</span>
          {(["UNMATCHED", "MATCHED", "ALL"] as const).map((st) => (
            <button
              key={st}
              onClick={() => {
                setStatusFilter(st);
                setPage(1);
              }}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition active:scale-95 ${
                statusFilter === st
                  ? "bg-slate-900 text-white shadow-md shadow-slate-900/20"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {st === "ALL" ? "All Statuses" : st}
            </button>
          ))}
        </div>

        {/* Gateway Select & Search */}
        <div className="flex items-center gap-3 flex-1 sm:max-w-md justify-end">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="search"
              placeholder="Search TrxID, phone or order..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-full focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 transition font-medium"
            />
          </div>

          <select
            value={gatewayFilter}
            onChange={(e) => {
              setGatewayFilter(e.target.value);
              setPage(1);
            }}
            className="text-xs font-semibold bg-slate-50 border border-slate-200 rounded-full px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
          >
            <option value="ALL">All Gateways</option>
            <option value="BKASH">bKash Only</option>
            <option value="NAGAD">Nagad Only</option>
          </select>
        </div>
      </div>

      {/* Inbound Transactions Table */}
      <div className="bg-white rounded-3xl border border-slate-100 shadow-[0_4px_25px_rgba(0,0,0,0.03)] overflow-hidden">
        <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-pink-600" />
            <span className="text-xs font-bold text-slate-800">
              Live Inbound Payment Transactions
            </span>
            <span className="text-xs text-slate-400">({txList.length} items)</span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50/70 border-b border-slate-100 text-slate-400 font-semibold uppercase tracking-wider text-[11px]">
                <th className="py-3.5 px-5">Gateway</th>
                <th className="py-3.5 px-4">TrxID</th>
                <th className="py-3.5 px-4">Sender Phone</th>
                <th className="py-3.5 px-4">Amount & Fee</th>
                <th className="py-3.5 px-4">Ingested At</th>
                <th className="py-3.5 px-4">Status & Linked Order</th>
                <th className="py-3.5 px-5 text-right">Reconciliation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isTxLoading ? (
                <tr>
                  <td colSpan={7}>
                    <LoadingState label="Loading MFS transactions..." />
                  </td>
                </tr>
              ) : isTxError ? (
                <tr>
                  <td colSpan={7}>
                    <ErrorState
                      message={(txError as any)?.response?.data?.error?.message || (txError as any)?.message || "Failed to load transactions"}
                      onRetry={() => refetchTx()}
                    />
                  </td>
                </tr>
              ) : txList.length === 0 ? (
                <tr>
                  <td colSpan={7}>
                    <EmptyState
                      title="No Transactions Found"
                      subtitle="No inbound MFS SMS records matched the current filter criteria."
                    />
                  </td>
                </tr>
              ) : (
                txList.map((tx: any) => {
                  const id = tx.id || tx.Id;
                  const gateway = tx.gateway || tx.Gateway;
                  const trxId = tx.trxId || tx.TrxId;
                  const senderPhone = tx.senderPhone || tx.SenderPhone;
                  const amount = parseFloat(tx.amount || tx.Amount || 0);
                  const fee = parseFloat(tx.feeDeducted || tx.FeeDeducted || 0);
                  const status = tx.status || tx.Status;
                  const createdAt = tx.createdAt || tx.CreatedAt;
                  const orderNumber = tx.orderNumber || tx.OrderNumber;
                  const orderId = tx.orderId || tx.OrderId;
                  const isBkash = gateway === "BKASH";

                  return (
                    <tr key={id} className="hover:bg-slate-50/70 transition">
                      {/* Gateway Badge */}
                      <td className="py-3.5 px-5">
                        <span
                          className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider inline-flex items-center gap-1 ${
                            isBkash
                              ? "bg-pink-50 text-pink-700 border border-pink-200"
                              : "bg-orange-50 text-orange-700 border border-orange-200"
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              isBkash ? "bg-pink-500" : "bg-orange-500"
                            }`}
                          />
                          {gateway}
                        </span>
                      </td>

                      {/* TrxID with Copy */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono font-bold text-slate-900 tracking-wide text-xs">
                            {trxId}
                          </span>
                          <button
                            onClick={() => copyToClipboard(trxId, id)}
                            className="p-1 hover:bg-slate-200/60 rounded text-slate-400 hover:text-slate-600 transition"
                            title="Copy TrxID"
                          >
                            {copiedId === id ? (
                              <Check className="w-3 h-3 text-emerald-600" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                          </button>
                        </div>
                      </td>

                      {/* Sender Phone */}
                      <td className="py-3.5 px-4 font-mono font-medium text-slate-700">
                        {senderPhone}
                      </td>

                      {/* Amount & Fee */}
                      <td className="py-3.5 px-4">
                        <div className="font-black font-mono text-slate-950 text-sm">
                          ৳{amount.toLocaleString()}
                        </div>
                        {fee > 0 && (
                          <div className="text-[10px] text-slate-400">
                            Fee deducted: ৳{fee.toFixed(2)}
                          </div>
                        )}
                      </td>

                      {/* Ingested At */}
                      <td className="py-3.5 px-4 text-slate-500 text-[11px]">
                        {new Date(createdAt).toLocaleString([], {
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </td>

                      {/* Status & Linked Order */}
                      <td className="py-3.5 px-4">
                        <div className="space-y-1">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                              status === "MATCHED"
                                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                : "bg-amber-50 text-amber-700 border border-amber-200"
                            }`}
                          >
                            {status === "MATCHED" ? (
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                            ) : (
                              <AlertCircle className="w-3 h-3 text-amber-600" />
                            )}
                            <span>{status}</span>
                          </span>

                          {orderNumber && (
                            <div className="flex items-center gap-1 text-[11px] font-mono font-semibold text-blue-600">
                              <span>Order: {orderNumber}</span>
                              {orderId && (
                                <button
                                  onClick={() => copyToClipboard(orderId, `ord-${orderId}`)}
                                  className="text-slate-400 hover:text-slate-600"
                                  title="Copy Order UUID"
                                >
                                  {copiedId === `ord-${orderId}` ? (
                                    <Check className="w-3 h-3 text-emerald-600" />
                                  ) : (
                                    <Copy className="w-3 h-3" />
                                  )}
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-5 text-right">
                        {status === "UNMATCHED" ? (
                          <button
                            onClick={() => {
                              setSelectedTx(tx);
                              setTargetOrderId("");
                              setSelectedOrderCandidate(null);
                            }}
                            className="px-3.5 py-1.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-full font-bold text-xs shadow-sm shadow-blue-500/20 inline-flex items-center gap-1.5 transition active:scale-95"
                          >
                            <LinkIcon className="w-3.5 h-3.5" />
                            <span>Link to Order</span>
                          </button>
                        ) : (
                          <span className="text-slate-400 text-[11px] font-semibold">
                            Matched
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

        {/* Server-side pagination */}
        {pagination.total > 0 && (
          <div className="p-4 border-t border-slate-100 bg-slate-50/40">
            <Pagination pagination={pagination} onPageChange={(p) => setPage(p)} />
          </div>
        )}
      </div>

      {/* Manual Order Matching Modal (Phase F8) */}
      {selectedTx && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 space-y-5">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <LinkIcon className="w-5 h-5 text-blue-600" />
                  <span>Manual Reconciliation Matcher</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Bind this unmatched MFS deposit to a pending order to advance status to CONFIRMED
                </p>
              </div>
              <button
                onClick={() => setSelectedTx(null)}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Inbound Transaction Summary Card */}
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Gateway Provider:</span>
                <span
                  className={`px-2.5 py-0.5 rounded-full font-black text-[10px] ${
                    (selectedTx.gateway || selectedTx.Gateway) === "BKASH"
                      ? "bg-pink-100 text-pink-700"
                      : "bg-orange-100 text-orange-700"
                  }`}
                >
                  {selectedTx.gateway || selectedTx.Gateway}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Transaction ID (TrxID):</span>
                <span className="font-mono font-bold text-slate-900">
                  {selectedTx.trxId || selectedTx.TrxId}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Deposit Amount:</span>
                <span className="font-black font-mono text-base text-slate-950">
                  ৳{parseFloat(selectedTx.amount || selectedTx.Amount || 0).toLocaleString()} BDT
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Customer Sender Phone:</span>
                <span className="font-mono font-bold text-blue-600">
                  {selectedTx.senderPhone || selectedTx.SenderPhone}
                </span>
              </div>
            </div>

            {/* Smart Candidate Auto-Suggestions */}
            <div className="space-y-2">
              <span className="text-xs font-bold text-slate-800 flex items-center justify-between">
                <span>Suggested Orders by Phone:</span>
                <span className="text-[10px] text-slate-400 font-normal">
                  {isOrdersLoading ? "Searching..." : `${candidateOrdersData?.length || 0} candidate(s)`}
                </span>
              </span>

              {candidateOrdersData && candidateOrdersData.length > 0 ? (
                <div className="space-y-1.5 max-h-36 overflow-y-auto">
                  {candidateOrdersData.map((ord: any) => {
                    const isSelected = targetOrderId === ord.id;
                    return (
                      <div
                        key={ord.id}
                        onClick={() => {
                          setTargetOrderId(ord.id);
                          setSelectedOrderCandidate(ord);
                        }}
                        className={`p-2.5 rounded-xl border cursor-pointer transition text-xs flex items-center justify-between ${
                          isSelected
                            ? "bg-blue-50 border-blue-500 text-blue-900 ring-2 ring-blue-500/20"
                            : "bg-white border-slate-200 hover:bg-slate-50 text-slate-700"
                        }`}
                      >
                        <div>
                          <div className="font-mono font-bold text-slate-900">
                            {ord.orderNumber}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {ord.customerName} • COD: ৳{ord.codAmount?.toLocaleString()}
                          </div>
                        </div>
                        <div className="text-right">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                            {ord.status}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="p-3 text-center bg-slate-50 rounded-xl text-slate-400 text-xs">
                  No pending order found matching phone{" "}
                  <strong>{selectedTx.senderPhone || selectedTx.SenderPhone}</strong>. You can paste the target Order UUID manually below.
                </div>
              )}
            </div>

            {/* Manual Order UUID input */}
            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">
                Target Order UUID
              </label>
              <input
                type="text"
                placeholder="e.g. 550e8400-e29b-41d4-a716-446655440000"
                value={targetOrderId}
                onChange={(e) => {
                  setTargetOrderId(e.target.value);
                  setSelectedOrderCandidate(null);
                }}
                className="w-full px-3.5 py-2 text-xs border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono transition"
              />
            </div>

            {/* Modal Actions */}
            <div className="pt-2 border-t border-slate-100 flex items-center justify-end gap-2.5">
              <button
                onClick={() => setSelectedTx(null)}
                className="px-4 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold rounded-full transition"
              >
                Cancel
              </button>
              <button
                onClick={() => matchMutation.mutate()}
                disabled={matchMutation.isPending || !targetOrderId}
                className="px-5 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 disabled:opacity-50 text-white text-xs font-bold rounded-full shadow-md shadow-blue-500/25 transition active:scale-95 flex items-center gap-1.5"
              >
                {matchMutation.isPending ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Reconciling...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Confirm Match</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
