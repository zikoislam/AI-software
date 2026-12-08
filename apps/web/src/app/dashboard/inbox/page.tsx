"use client";

import React, { useState, useEffect, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import {
  MessageSquare,
  Search,
  Send,
  User,
  Shield,
  Bot,
  UserCheck,
  Clock,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Sparkles,
  ToggleLeft,
  ToggleRight,
  Filter,
  Check,
  AlertTriangle,
  Radio,
  Globe,
} from "lucide-react";

interface Thread {
  id: string;
  platform: "FACEBOOK" | "WHATSAPP" | "INSTAGRAM";
  platformPageId: string | null;
  customerSenderId: string;
  customerName: string | null;
  customerPhone: string | null;
  lastMessageText: string | null;
  lastMessageDirection: "INBOUND" | "OUTBOUND";
  lastInboundAt: string;
  lastOutboundAt: string | null;
  isHumanHandoff: boolean;
  handoffUntil: string | null;
  status: "OPEN" | "RESOLVED" | "HANDOFF";
  createdAt: string;
  updatedAt: string;
}

interface Message {
  id: string;
  direction: "INBOUND" | "OUTBOUND";
  platform: "FACEBOOK" | "WHATSAPP" | "INSTAGRAM";
  customerSenderId: string;
  messageText: string;
  messageType: string;
  deliveryStatus: string;
  metaMessageId: string | null;
  matchedProductTitle?: string | null;
  errorMessage: string | null;
  createdAt: string;
}

export default function InboxPage() {
  const queryClient = useQueryClient();
  const [selectedThreadId, setSelectedThreadId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [platformFilter, setPlatformFilter] = useState<string>("ALL");
  const [replyInput, setReplyInput] = useState("");
  const [notification, setNotification] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // 1. Fetch conversation threads (3s auto-refresh for live inbox feel)
  const {
    data: threadsData,
    isLoading: isThreadsLoading,
    refetch: refetchThreads,
    isRefetching,
  } = useQuery({
    queryKey: ["conversations", "threads", platformFilter, searchQuery],
    queryFn: async () => {
      const params: any = { limit: 50 };
      if (platformFilter !== "ALL") params.platform = platformFilter;
      if (searchQuery.trim()) params.search = searchQuery.trim();
      const res = await api.get("/conversations/threads", { params });
      return res.data?.data || [];
    },
    refetchInterval: 5_000,
  });

  const threads: Thread[] = threadsData || [];

  // Auto-select first thread on initial load
  useEffect(() => {
    if (!selectedThreadId && threads.length > 0) {
      setSelectedThreadId(threads[0].id);
    }
  }, [threads, selectedThreadId]);

  const selectedThread = threads.find((t) => t.id === selectedThreadId) || threads[0] || null;

  // 2. Fetch messages for active thread
  const { data: messagesData, isLoading: isMessagesLoading } = useQuery({
    queryKey: ["conversations", "messages", selectedThread?.id],
    queryFn: async () => {
      if (!selectedThread?.id) return [];
      const res = await api.get(`/conversations/threads/${selectedThread.id}/messages`);
      return res.data?.data || [];
    },
    enabled: !!selectedThread?.id,
    refetchInterval: 3_000,
  });

  const messages: Message[] = messagesData || [];

  // Auto-scroll chat to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  // 3. Send Manual CSR Reply Mutation
  const replyMutation = useMutation({
    mutationFn: async ({ threadId, messageText }: { threadId: string; messageText: string }) => {
      const res = await api.post(`/conversations/threads/${threadId}/reply`, { messageText });
      return res.data;
    },
    onSuccess: () => {
      setReplyInput("");
      queryClient.invalidateQueries({ queryKey: ["conversations", "messages", selectedThread?.id] });
      queryClient.invalidateQueries({ queryKey: ["conversations", "threads"] });
      setNotification({ type: "success", message: "Reply delivered to customer." });
    },
    onError: (err: any) => {
      const errorMsg = err?.response?.data?.error?.message || err?.message || "Failed to send reply.";
      setNotification({ type: "error", message: errorMsg });
    },
  });

  // 4. Toggle Human Handoff Mutation
  const handoffMutation = useMutation({
    mutationFn: async ({ threadId, isHumanHandoff }: { threadId: string; isHumanHandoff: boolean }) => {
      const res = await api.patch(`/conversations/threads/${threadId}/handoff`, {
        isHumanHandoff,
        durationMinutes: 60,
      });
      return res.data?.data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["conversations", "threads"] });
      const statusText = data.isHumanHandoff
        ? "Human handoff active (Bot paused for 60m)."
        : "Automated Bot re-enabled for customer.";
      setNotification({ type: "success", message: statusText });
    },
    onError: (err: any) => {
      setNotification({ type: "error", message: err?.message || "Failed to toggle handoff status." });
    },
  });

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyInput.trim() || !selectedThread) return;
    replyMutation.mutate({
      threadId: selectedThread.id,
      messageText: replyInput.trim(),
    });
  };

  // Quick reply snippet buttons
  const quickSnippets = [
    "অর্ডার কনফার্ম করতে অনুগ্রহ করে আপনার নাম, মোবাইল নম্বর এবং সম্পূর্ণ ঠিকানা লিখে পাঠান।",
    "ঢাকা সিটিতে ডেলিভারি চার্জ ৳৮০ এবং ঢাকার বাইরে ৳১৫০। ২-৩ কার্যদিবসে ডেলিভারি সম্পন্ন হয়।",
    "অনুগ্রহ করে বিকাশ/নগদে ১০০ টাকা ডেলিভারি চার্জ অগ্রিম পাঠিয়ে TrxID টি দিন।",
  ];

  return (
    <div className="h-[calc(100vh-80px)] flex flex-col space-y-3 font-sans">
      {/* Toast Alert */}
      {notification && (
        <div
          className={`p-3 rounded-xl flex items-center justify-between text-xs font-semibold shadow-md transition-all shrink-0 ${
            notification.type === "success"
              ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
              : "bg-rose-50 text-rose-800 border border-rose-200"
          }`}
        >
          <div className="flex items-center gap-2">
            {notification.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600" />
            )}
            <span>{notification.message}</span>
          </div>
          <button onClick={() => setNotification(null)} className="text-slate-400 hover:text-slate-700">
            ✕
          </button>
        </div>
      )}

      {/* Main Split-Pane Workspace */}
      <div className="flex-1 grid grid-cols-1 md:grid-cols-12 gap-4 bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        {/* Left Column: Threads Navigation (4 cols) */}
        <aside className="md:col-span-4 border-r border-slate-200/80 flex flex-col h-full bg-slate-50/50">
          {/* Header & Filter */}
          <div className="p-4 border-b border-slate-200/80 space-y-3 shrink-0">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <MessageSquare className="w-5 h-5 text-blue-600" />
                <h1 className="text-base font-black text-slate-900 tracking-tight">Conversations</h1>
              </div>
              <button
                onClick={() => refetchThreads()}
                disabled={isRefetching}
                className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-500"
                title="Refresh threads"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isRefetching ? "animate-spin text-blue-600" : ""}`} />
              </button>
            </div>

            {/* Search Box */}
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search phone, name, or text..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* Platform Filter Buttons */}
            <div className="flex gap-1.5 text-[11px] font-bold">
              {["ALL", "FACEBOOK", "WHATSAPP"].map((p) => (
                <button
                  key={p}
                  onClick={() => setPlatformFilter(p)}
                  className={`px-3 py-1 rounded-lg border transition ${
                    platformFilter === p
                      ? "bg-blue-600 text-white border-blue-600 shadow-sm"
                      : "bg-white text-slate-600 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  {p === "ALL" ? "All" : p === "FACEBOOK" ? "Messenger" : "WhatsApp"}
                </button>
              ))}
            </div>
          </div>

          {/* Threads Scrollable List */}
          <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
            {isThreadsLoading ? (
              <div className="p-8 text-center text-xs text-slate-400">Loading conversation threads...</div>
            ) : threads.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <MessageSquare className="w-8 h-8 text-slate-300 mx-auto" />
                <p className="text-xs text-slate-500 font-semibold">No customer chats found</p>
                <p className="text-[11px] text-slate-400">Inbound chats from Facebook &amp; WhatsApp will appear here live.</p>
              </div>
            ) : (
              threads.map((thread) => {
                const isSelected = thread.id === selectedThread?.id;
                const isWa = thread.platform === "WHATSAPP";

                return (
                  <button
                    key={thread.id}
                    onClick={() => setSelectedThreadId(thread.id)}
                    className={`w-full text-left p-3.5 transition flex items-start gap-3 ${
                      isSelected
                        ? "bg-blue-50/80 border-l-4 border-l-blue-600 shadow-inner"
                        : "hover:bg-slate-100/70"
                    }`}
                  >
                    {/* Platform Icon Badge */}
                    <div
                      className={`h-9 w-9 rounded-xl flex items-center justify-center font-bold text-xs text-white shrink-0 mt-0.5 shadow-sm ${
                        isWa ? "bg-emerald-600" : "bg-blue-600"
                      }`}
                    >
                      {isWa ? "W" : "F"}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1 mb-0.5">
                        <span className="font-bold text-xs text-slate-900 truncate">
                          {thread.customerName || thread.customerPhone || `User ${thread.customerSenderId.slice(0, 8)}`}
                        </span>
                        <span className="text-[10px] text-slate-400 shrink-0 font-medium">
                          {thread.lastInboundAt
                            ? new Date(thread.lastInboundAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
                            : ""}
                        </span>
                      </div>

                      <p className="text-[11px] text-slate-500 truncate font-normal">
                        {thread.lastMessageText || "Sent an attachment"}
                      </p>

                      <div className="flex items-center gap-2 mt-1.5">
                        <span
                          className={`text-[9px] font-extrabold px-1.5 py-0.2 rounded ${
                            isWa ? "bg-emerald-100 text-emerald-800" : "bg-blue-100 text-blue-800"
                          }`}
                        >
                          {isWa ? "WhatsApp" : "Messenger"}
                        </span>

                        {thread.isHumanHandoff && (
                          <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 flex items-center gap-1">
                            <UserCheck className="w-2.5 h-2.5" />
                            <span>Staff Takeover</span>
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Right Column: Chat History & Action Bar (8 cols) */}
        <section className="md:col-span-8 flex flex-col h-full bg-white">
          {!selectedThread ? (
            <div className="flex-1 flex items-center justify-center p-8 text-center text-slate-400 text-xs">
              Select a conversation to view chat stream
            </div>
          ) : (
            <>
              {/* Thread Header Toolbar */}
              <div className="p-4 border-b border-slate-200/80 flex items-center justify-between bg-white shrink-0">
                <div className="flex items-center gap-3">
                  <div
                    className={`h-10 w-10 rounded-xl flex items-center justify-center font-bold text-sm text-white shadow-sm ${
                      selectedThread.platform === "WHATSAPP" ? "bg-emerald-600" : "bg-blue-600"
                    }`}
                  >
                    {selectedThread.platform === "WHATSAPP" ? "W" : "F"}
                  </div>
                  <div>
                    <div className="font-bold text-sm text-slate-900 flex items-center gap-2">
                      <span>{selectedThread.customerName || selectedThread.customerPhone || selectedThread.customerSenderId}</span>
                      <span className="text-[10px] text-emerald-600 font-semibold bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200 flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                        <span>Active 24h Window</span>
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 font-mono mt-0.5">
                      Sender ID: {selectedThread.customerSenderId} • Platform: {selectedThread.platform}
                    </div>
                  </div>
                </div>

                {/* Human Handoff Control */}
                <div className="flex items-center gap-3">
                  <button
                    onClick={() =>
                      handoffMutation.mutate({
                        threadId: selectedThread.id,
                        isHumanHandoff: !selectedThread.isHumanHandoff,
                      })
                    }
                    disabled={handoffMutation.isPending}
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-bold transition shadow-sm ${
                      selectedThread.isHumanHandoff
                        ? "bg-amber-500 text-white border-amber-600 hover:bg-amber-600"
                        : "bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200"
                    }`}
                    title={
                      selectedThread.isHumanHandoff
                        ? "Bot auto-reply is paused for this customer"
                        : "Click to pause bot and take over manually"
                    }
                  >
                    {selectedThread.isHumanHandoff ? (
                      <>
                        <UserCheck className="w-3.5 h-3.5" />
                        <span>Human Handoff Active</span>
                      </>
                    ) : (
                      <>
                        <Bot className="w-3.5 h-3.5 text-blue-600" />
                        <span>Auto-Bot Active (Takeover)</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Chat Messages Stream */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3.5 bg-slate-50/60">
                {isMessagesLoading ? (
                  <div className="p-8 text-center text-xs text-slate-400">Loading chat history...</div>
                ) : messages.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-400">No chat messages logged in this thread yet.</div>
                ) : (
                  messages.map((msg) => {
                    const isInbound = msg.direction === "INBOUND";
                    const isAiReply = msg.messageType === "AUTO_REPLY_AI";
                    const isRuleReply = msg.messageType === "AUTO_REPLY_RULE";
                    const isCsr = msg.messageType === "MANUAL_CSR";

                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${isInbound ? "items-start" : "items-end"} space-y-1`}
                      >
                        {/* Bubble */}
                        <div
                          className={`max-w-[78%] px-4 py-2.5 rounded-2xl text-xs leading-relaxed shadow-sm whitespace-pre-wrap ${
                            isInbound
                              ? "bg-white text-slate-900 border border-slate-200/80 rounded-bl-sm"
                              : isCsr
                              ? "bg-blue-600 text-white rounded-br-sm"
                              : isAiReply
                              ? "bg-purple-600 text-white rounded-br-sm"
                              : "bg-emerald-600 text-white rounded-br-sm"
                          }`}
                        >
                          {msg.messageText}
                        </div>

                        {/* Meta Tags Footer */}
                        <div className="flex items-center gap-1.5 text-[10px] text-slate-400 px-1 font-medium">
                          <span>
                            {msg.createdAt
                              ? new Date(msg.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
                              : ""}
                          </span>

                          {!isInbound && (
                            <>
                              <span>•</span>
                              <span
                                className={`font-bold px-1.5 py-0.2 rounded text-[9px] ${
                                  isCsr
                                    ? "bg-blue-100 text-blue-800"
                                    : isAiReply
                                    ? "bg-purple-100 text-purple-800"
                                    : "bg-emerald-100 text-emerald-800"
                                }`}
                              >
                                {isCsr ? "Staff CSR" : isAiReply ? "Bot: AI RAG" : "Bot: Rule"}
                              </span>

                              {msg.deliveryStatus === "FAILED" ? (
                                <span className="text-rose-600 font-bold flex items-center gap-0.5">
                                  <AlertCircle className="w-3 h-3" />
                                  <span>Failed</span>
                                </span>
                              ) : (
                                <span className="text-slate-400 flex items-center gap-0.5">
                                  <Check className="w-3 h-3 text-emerald-600" />
                                  <span>Delivered</span>
                                </span>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Quick Snippet Chips */}
              <div className="px-4 py-2 border-t border-slate-100 bg-white flex items-center gap-2 overflow-x-auto shrink-0">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider shrink-0">
                  Quick Reply:
                </span>
                {quickSnippets.map((snippet, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setReplyInput(snippet)}
                    className="text-[11px] px-2.5 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 whitespace-nowrap font-medium transition"
                  >
                    {snippet.slice(0, 32)}...
                  </button>
                ))}
              </div>

              {/* Reply Input Bar */}
              <form onSubmit={handleSend} className="p-3.5 border-t border-slate-200/80 bg-white flex items-center gap-2.5 shrink-0">
                <input
                  type="text"
                  placeholder="Type a manual reply to send via Meta Graph API..."
                  value={replyInput}
                  onChange={(e) => setReplyInput(e.target.value)}
                  className="flex-1 px-4 py-2.5 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600 text-slate-800"
                />
                <button
                  type="submit"
                  disabled={replyMutation.isPending || !replyInput.trim()}
                  className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-md shadow-blue-600/20 flex items-center gap-1.5 transition disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{replyMutation.isPending ? "Sending..." : "Send"}</span>
                </button>
              </form>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
