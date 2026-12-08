"use client";

import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import {
  Settings,
  Share2,
  Globe,
  Radio,
  Truck,
  Smartphone,
  Key,
  ShieldCheck,
  Copy,
  Check,
  Plus,
  Trash2,
  Power,
  ExternalLink,
  Eye,
  EyeOff,
  RefreshCw,
  HelpCircle,
  Store,
  Users,
  CheckCircle2,
  AlertCircle,
  Sliders,
  Terminal,
  History,
  Bot,
  Sparkles,
  Save,
  Info,
  MapPin,
  RotateCcw,
  MessageSquare,
  Tag,
  Heart,
  BarChart2,
  Activity,
  Send,
  ShieldAlert,
  ShieldX,
} from "lucide-react";

interface ChannelMapping {
  id: string;
  tenantId: string;
  platform: "FACEBOOK" | "WHATSAPP" | "INSTAGRAM";
  platformPageId: string;
  maskedToken: string;
  tokenLast4: string | null;
  tokenEncrypted: boolean;
  webhookVerifyToken: string;
  isActive: boolean;
  tokenValidationStatus?: string;
  tokenValidationMessage?: string | null;
  tokenLastValidatedAt?: string;
  tokenRotatedAt?: string;
  lastWebhookAt?: string;
  lastWebhookEventId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export default function SettingsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<"integrations" | "store" | "security" | "autoreply" | "tracking" | "fraud">("integrations");

  // Fraud & Conditional COD state
  const [isConditionalCodEnabled, setIsConditionalCodEnabled] = useState(true);
  const [lockCodOnRtoCount, setLockCodOnRtoCount] = useState<number>(1);
  const [lockCodOnRiskScore, setLockCodOnRiskScore] = useState<number>(60);
  const [lockCodOnHighOrderValue, setLockCodOnHighOrderValue] = useState<number>(5000);
  const [advanceChargeInsideDhaka, setAdvanceChargeInsideDhaka] = useState<number>(70);
  const [advanceChargeOutsideDhaka, setAdvanceChargeOutsideDhaka] = useState<number>(130);
  const [bkashMerchantNumber, setBkashMerchantNumber] = useState("");
  const [nagadMerchantNumber, setNagadMerchantNumber] = useState("");
  const [autoSendAdvancePaymentPrompt, setAutoSendAdvancePaymentPrompt] = useState(true);
  const [advancePromptTemplate, setAdvancePromptTemplate] = useState("");

  // Tracking & Data Layer state
  const [ga4MeasurementId, setGa4MeasurementId] = useState("");
  const [ga4ApiSecret, setGa4ApiSecret] = useState("");
  const [gtmContainerId, setGtmContainerId] = useState("");
  const [metaPixelId, setMetaPixelId] = useState("");
  const [metaCapiToken, setMetaCapiToken] = useState("");
  const [metaTestEventCode, setMetaTestEventCode] = useState("");
  const [tiktokPixelId, setTiktokPixelId] = useState("");
  const [isServerSideEnabled, setIsServerSideEnabled] = useState(true);
  const [isDataLayerEnabled, setIsDataLayerEnabled] = useState(true);
  const [snippetCopied, setSnippetCopied] = useState(false);
  const [testEventResult, setTestEventResult] = useState<any>(null);

  // Auto-Reply state
  const [autoReplyEnabled, setAutoReplyEnabled] = useState(true);
  const [autoReplyMode, setAutoReplyMode] = useState<"RULE_BASED" | "AI_RAG" | "HYBRID">("HYBRID");
  const [welcomeMessage, setWelcomeMessage] = useState("ধন্যবাদ মেসেজ দেয়ার জন্য! আমাদের কোন প্রোডাক্টটি সম্পর্কে জানতে চান?");
  const [priceTemplate, setPriceTemplate] = useState("{{title}}\nমূল্য: ৳{{price}}\nসাইজ: {{sizes}}\nকালার: {{colors}}\nস্টক: {{stock}}");
  const [outOfStockMessage, setOutOfStockMessage] = useState("দুঃখিত, {{title}} প্রোডাক্টটি এই মুহূর্তে স্টকে নেই। খুব শীঘ্রই পুনরায় স্টক করা হবে।");
  const [handoffMessage, setHandoffMessage] = useState("একজন সাপোর্ট প্রতিনিধি কিছুক্ষণের মধ্যেই আপনার মেসেজের উত্তর দেবেন। একটু অপেক্ষা করুন।");
  const [commentReplyEnabled, setCommentReplyEnabled] = useState(true);
  const [publicCommentTemplate, setPublicCommentTemplate] = useState("ধন্যবাদ {{name}}! বিস্তারিত তথ্য ও অফার মূল্য আপনার ইনবক্সে পাঠিয়ে দিয়েছি। অনুগ্রহ করে ইনবক্স চেক করুন। 😊");

  // Business FAQs & Knowledge Base state (Self AI Training)
  const [aiTone, setAiTone] = useState<"FRIENDLY" | "PROFESSIONAL" | "DIRECT">("FRIENDLY");
  const [deliveryPolicy, setDeliveryPolicy] = useState("আমাদের সারা বাংলাদেশে ক্যাশ অন হোম ডেলিভারি সুবিধা রয়েছে। ঢাকা সিটিতে ২-৩ দিন এবং ঢাকার বাইরে ৩-৫ কার্যদিবসের মধ্যে ডেলিভারি সম্পন্ন হয়।");
  const [returnPolicy, setReturnPolicy] = useState("ডেলিভারি ম্যানের সামনে প্রোডাক্ট চেক করে দেখে রিসিভ করতে পারবেন। কোনো সমস্যা বা সাইজ না মিললে সাথে সাথে ডেলিভারি চার্জ দিয়ে রিটার্ন করতে পারবেন।");
  const [storeAddress, setStoreAddress] = useState("আমাদের শোরুম: শপ নং ৪২, ৩য় তলা, বসুন্ধরা সিটি শপিং মল, পান্থপথ, ঢাকা। প্রতিদিন সকাল ১০টা থেকে রাত ৮টা পর্যন্ত খোলা থাকে।");
  const [customFaqs, setCustomFaqs] = useState<Array<{ question: string; answer: string; keywords?: string[] }>>([
    {
      question: "ডেলিভারি চার্জ কত?",
      answer: "ঢাকার ভেতরে ডেলিভারি চার্জ ৬০ টাকা এবং ঢাকার বাইরে ১২০ টাকা।",
      keywords: ["ডেলিভারি চার্জ", "চার্জ কত", "delivery charge"],
    },
    {
      question: "ক্যাশ অন ডেলিভারি (COD) কি আছে?",
      answer: "জি হ্যাঁ! পণ্য হাতে পেয়ে ডেলিভারি ম্যানের কাছে মূল্য পরিশোধ (Cash on Delivery) করতে পারবেন।",
      keywords: ["ক্যাশ অন", "cod", "cash on delivery", "হাতে পেয়ে"],
    },
  ]);
  const [newFaqQuestion, setNewFaqQuestion] = useState("");
  const [newFaqAnswer, setNewFaqAnswer] = useState("");
  const [newFaqKeywords, setNewFaqKeywords] = useState("");

  // Integrations state
  const [isConnectModalOpen, setIsConnectModalOpen] = useState(false);
  const [selectedPlatform, setSelectedPlatform] = useState<"FACEBOOK" | "WHATSAPP" | "INSTAGRAM">("FACEBOOK");
  const [platformPageId, setPlatformPageId] = useState("");
  const [pageAccessToken, setPageAccessToken] = useState("");
  const [webhookVerifyToken, setWebhookVerifyToken] = useState("");
  const [showAccessToken, setShowAccessToken] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [notification, setNotification] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [showGuide, setShowGuide] = useState(false);
  const [rotateChannel, setRotateChannel] = useState<ChannelMapping | null>(null);
  const [rotateTokenValue, setRotateTokenValue] = useState("");
  const [rotateValidate, setRotateValidate] = useState(true);
  const [showRotateToken, setShowRotateToken] = useState(false);
  const [auditChannel, setAuditChannel] = useState<ChannelMapping | null>(null);

  // 1. Fetch system webhook information
  const { data: webhookInfo } = useQuery({
    queryKey: ["integrations", "webhook-info"],
    queryFn: async () => {
      const res = await api.get("/integrations/webhook-info");
      return res.data?.data;
    },
  });

  // 2. Fetch connected channels for current tenant
  const {
    data: channels = [],
    isLoading: isChannelsLoading,
    refetch: refetchChannels,
    isRefetching,
  } = useQuery<ChannelMapping[]>({
    queryKey: ["integrations", "channels"],
    queryFn: async () => {
      const res = await api.get("/integrations/channels");
      return res.data?.data || [];
    },
  });

  // 3. Fetch auto-reply settings
  const { data: autoReplySettingsData, isLoading: isAutoReplyLoading } = useQuery({
    queryKey: ["conversations", "settings"],
    queryFn: async () => {
      const res = await api.get("/conversations/settings");
      return res.data?.data;
    },
  });

  React.useEffect(() => {
    if (autoReplySettingsData) {
      const data = Array.isArray(autoReplySettingsData)
        ? autoReplySettingsData[0]
        : autoReplySettingsData;
      if (!data) return;

      if (typeof data.isEnabled === "boolean") setAutoReplyEnabled(data.isEnabled);
      if (typeof data.IsEnabled === "boolean") setAutoReplyEnabled(data.IsEnabled);
      if (data.mode || data.replyMode || data.ReplyMode) {
        setAutoReplyMode(data.mode || data.replyMode || data.ReplyMode);
      }
      if (data.welcomeMessage || data.WelcomeMessage) {
        setWelcomeMessage(data.welcomeMessage || data.WelcomeMessage);
      }
      if (data.defaultPriceTemplate || data.DefaultPriceTemplate) {
        setPriceTemplate(data.defaultPriceTemplate || data.DefaultPriceTemplate);
      }
      if (data.outOfStockMessage || data.OutOfStockMessage) {
        setOutOfStockMessage(data.outOfStockMessage || data.OutOfStockMessage);
      }
      if (data.humanHandoffMessage || data.HumanHandoffMessage) {
        setHandoffMessage(data.humanHandoffMessage || data.HumanHandoffMessage);
      }
      if (typeof data.commentReplyEnabled === "boolean") {
        setCommentReplyEnabled(data.commentReplyEnabled);
      } else if (typeof data.CommentReplyEnabled === "boolean") {
        setCommentReplyEnabled(data.CommentReplyEnabled);
      }
      if (data.publicCommentTemplate || data.PublicCommentTemplate) {
        setPublicCommentTemplate(data.publicCommentTemplate || data.PublicCommentTemplate);
      }
      if (data.deliveryPolicy || data.DeliveryPolicy) {
        setDeliveryPolicy(data.deliveryPolicy || data.DeliveryPolicy);
      }
      if (data.returnPolicy || data.ReturnPolicy) {
        setReturnPolicy(data.returnPolicy || data.ReturnPolicy);
      }
      if (data.storeAddress || data.StoreAddress) {
        setStoreAddress(data.storeAddress || data.StoreAddress);
      }
      if (data.aiTone || data.AiTone) {
        setAiTone(data.aiTone || data.AiTone);
      }
      const rawFaq = data.customFaqJson || data.CustomFaqJson;
      if (rawFaq) {
        try {
          const parsed = typeof rawFaq === "string" ? JSON.parse(rawFaq) : rawFaq;
          if (Array.isArray(parsed) && parsed.length > 0) {
            setCustomFaqs(parsed);
          }
        } catch {
          // ignore invalid json
        }
      }
    }
  }, [autoReplySettingsData]);

  // Save auto-reply settings mutation
  const saveAutoReplyMutation = useMutation({
    mutationFn: async (payload: {
      isEnabled: boolean;
      replyMode: "RULE_BASED" | "AI_RAG" | "HYBRID";
      mode?: "RULE_BASED" | "AI_RAG" | "HYBRID";
      welcomeMessage: string;
      defaultPriceTemplate: string;
      outOfStockMessage: string;
      humanHandoffMessage: string;
      commentReplyEnabled: boolean;
      publicCommentTemplate: string;
      deliveryPolicy: string;
      returnPolicy: string;
      storeAddress: string;
      customFaqJson: string;
      aiTone: "FRIENDLY" | "PROFESSIONAL" | "DIRECT";
    }) => {
      const res = await api.put("/conversations/auto-reply-settings", payload);
      return res.data?.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["conversations", "settings"] });
      setNotification({ type: "success", message: "Auto-reply, Knowledge Base & AI settings saved successfully." });
    },
    onError: (err: any) => {
      setNotification({
        type: "error",
        message: err.response?.data?.message || "Failed to update auto-reply configuration.",
      });
    },
  });

  // 3. Fetch Tracking Settings
  const { data: trackingResponse, isLoading: isTrackingLoading } = useQuery({
    queryKey: ["tracking-settings"],
    queryFn: async () => {
      const res = await api.get("/tracking/settings");
      const d = res.data?.data?.settings;
      if (d) {
        setGa4MeasurementId(d.Ga4MeasurementId || d.ga4MeasurementId || "");
        setGa4ApiSecret(d.Ga4ApiSecret || d.ga4ApiSecret || "");
        setGtmContainerId(d.GtmContainerId || d.gtmContainerId || "");
        setMetaPixelId(d.MetaPixelId || d.metaPixelId || "");
        setMetaCapiToken(d.MetaCapiToken || d.metaCapiToken || "");
        setMetaTestEventCode(d.MetaTestEventCode || d.metaTestEventCode || "");
        setTiktokPixelId(d.TiktokPixelId || d.tiktokPixelId || "");
        setIsServerSideEnabled(d.IsServerSideEnabled !== false && d.isServerSideEnabled !== false);
        setIsDataLayerEnabled(d.IsDataLayerEnabled !== false && d.isDataLayerEnabled !== false);
      }
      return res.data?.data;
    },
  });

  // Save Tracking Settings Mutation
  const saveTrackingMutation = useMutation({
    mutationFn: async (payload: any) => {
      const res = await api.put("/tracking/settings", payload);
      return res.data?.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tracking-settings"] });
      setNotification({
        type: "success",
        message: "Tracking configurations (GA4, GTM & Meta CAPI) updated successfully!",
      });
    },
    onError: (err: any) => {
      setNotification({
        type: "error",
        message: err.response?.data?.message || err.message || "Failed to save tracking settings.",
      });
    },
  });

  // Send Test Event Mutation
  const sendTestEventMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post("/tracking/test-event", {
        eventName: "Purchase",
        value: 1250,
        currency: "BDT",
        orderId: `TEST-${Date.now().toString().slice(-6)}`,
        customerPhone: "+8801712345678",
        customerEmail: "demo.customer@fcommerce.com",
        customerName: "Rahim Chowdhury",
        city: "Dhaka",
        items: [
          { sku: "TEST-ITEM-1", name: "Premium Polo Shirt", price: 1250, quantity: 1 },
        ],
      });
      return res.data?.data;
    },
    onSuccess: (data: any) => {
      setTestEventResult(data);
      setNotification({
        type: "success",
        message: `Test event sent successfully! Meta CAPI: ${data?.meta?.status || "sent"}, GA4: ${data?.ga4?.status || "sent"}.`,
      });
    },
    onError: (err: any) => {
      setNotification({
        type: "error",
        message: err.response?.data?.message || "Failed to dispatch test event.",
      });
    },
  });

  // 4. Fetch Fraud & Conditional COD Settings
  const { data: fraudSettingsData } = useQuery({
    queryKey: ["fraud-settings"],
    queryFn: async () => {
      const res = await api.get("/risk/fraud-settings");
      const d = res.data?.data;
      if (d) {
        setIsConditionalCodEnabled(d.isConditionalCodEnabled !== false);
        setLockCodOnRtoCount(d.lockCodOnRtoCount ?? 1);
        setLockCodOnRiskScore(d.lockCodOnRiskScore ?? 60);
        setLockCodOnHighOrderValue(d.lockCodOnHighOrderValue ?? 5000);
        setAdvanceChargeInsideDhaka(d.advanceChargeInsideDhaka ?? 70);
        setAdvanceChargeOutsideDhaka(d.advanceChargeOutsideDhaka ?? 130);
        setBkashMerchantNumber(d.bkashMerchantNumber || "");
        setNagadMerchantNumber(d.nagadMerchantNumber || "");
        setAutoSendAdvancePaymentPrompt(d.autoSendAdvancePaymentPrompt !== false);
        setAdvancePromptTemplate(d.advancePromptTemplate || "");
      }
      return d;
    },
  });

  // Save Fraud Settings Mutation
  const saveFraudMutation = useMutation({
    mutationFn: async (payload: any) => {
      const res = await api.put("/risk/fraud-settings", payload);
      return res.data?.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["fraud-settings"] });
      setNotification({
        type: "success",
        message: "Fraud Guard & Conditional COD configuration saved successfully!",
      });
    },
    onError: (err: any) => {
      setNotification({
        type: "error",
        message: err.response?.data?.message || err.message || "Failed to save fraud settings.",
      });
    },
  });

  // Connect Channel Mutation
  const connectMutation = useMutation({
    mutationFn: async (payload: {
      platform: "FACEBOOK" | "WHATSAPP" | "INSTAGRAM";
      platformPageId: string;
      pageAccessToken: string;
      webhookVerifyToken?: string;
    }) => {
      const res = await api.post("/integrations/channels", payload);
      return res.data?.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["integrations", "channels"] });
      setNotification({
        type: "success",
        message: `Successfully connected ${
          selectedPlatform === "FACEBOOK"
            ? "Facebook Page"
            : selectedPlatform === "WHATSAPP"
            ? "WhatsApp Number"
            : "Instagram Account"
        }! Copy the per-channel verify token into your Meta App webhook config.`,
      });
      setIsConnectModalOpen(false);
      setPlatformPageId("");
      setPageAccessToken("");
      setWebhookVerifyToken("");
    },
    onError: (err: any) => {
      const errorMsg =
        err?.response?.data?.error?.message ||
        err?.message ||
        "Failed to connect channel. Please verify credentials.";
      setNotification({ type: "error", message: errorMsg });
    },
  });

  // Toggle Active State Mutation
  const toggleMutation = useMutation({
    mutationFn: async ({ id, isActive }: { id: string; isActive: boolean }) => {
      const res = await api.patch(`/integrations/channels/${id}/toggle`, { isActive });
      return res.data?.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["integrations", "channels"] });
      setNotification({ type: "success", message: "Channel status updated successfully." });
    },
    onError: (err: any) => {
      const errorMsg = err?.response?.data?.error?.message || "Failed to update channel status.";
      setNotification({ type: "error", message: errorMsg });
    },
  });

  // Delete Channel Mutation
  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await api.delete(`/integrations/channels/${id}`);
      return res.data?.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["integrations", "channels"] });
      setNotification({ type: "success", message: "Channel disconnected successfully." });
      setDeleteConfirmId(null);
    },
    onError: (err: any) => {
      const errorMsg = err?.response?.data?.error?.message || "Failed to disconnect channel.";
      setNotification({ type: "error", message: errorMsg });
    },
  });

  // Validate Token Mutation (provider-side Graph API check)
  const validateMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await api.post(`/integrations/channels/${id}/validate-token`, {});
      return res.data?.data;
    },
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: ["integrations", "channels"] });
      const status = data?.validation?.status || "UNKNOWN";
      const msg = data?.validation?.message || "";
      setNotification(
        status === "VALID"
          ? { type: "success", message: `Token validated with provider: ${msg}` }
          : { type: "error", message: `Token validation result: ${status}${msg ? ` — ${msg}` : ""}` }
      );
    },
    onError: (err: any) => {
      setNotification({ type: "error", message: err?.response?.data?.error?.message || "Token validation failed." });
    },
  });

  // Rotate Token Mutation (encrypt + store new token)
  const rotateMutation = useMutation({
    mutationFn: async (payload: { id: string; pageAccessToken: string; validateToken: boolean }) => {
      const { id, ...body } = payload;
      const res = await api.post(`/integrations/channels/${id}/rotate-token`, body);
      return res.data?.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["integrations", "channels"] });
      setNotification({ type: "success", message: "Access token rotated and stored encrypted." });
      setRotateChannel(null);
      setRotateTokenValue("");
    },
    onError: (err: any) => {
      setNotification({ type: "error", message: err?.response?.data?.error?.message || "Failed to rotate token." });
    },
  });

  // Channel Audit History (loaded on demand)
  const { data: auditData, isLoading: isAuditLoading } = useQuery({
    queryKey: ["integrations", "channel-audit", auditChannel?.id],
    queryFn: async () => {
      const res = await api.get(`/integrations/channels/${auditChannel!.id}/audit`, {
        params: { page: 1, limit: 20 },
      });
      return res.data?.data || [];
    },
    enabled: !!auditChannel,
  });

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const originUrl = typeof window !== "undefined" ? window.location.origin : "http://localhost:5000";
  const callbackUrl = `${originUrl}/api/v1/webhooks/meta`;
  const mfsWebhookUrl = `${originUrl}/api/v1/webhooks/mfs/sms`;
  const courierWebhookUrl = `${originUrl}/api/v1/webhooks/courier/{provider}`;
  const posSyncUrl = `${originUrl}/api/v1/pos/sync`;

  const verifyTokenStrategy = webhookInfo?.verifyTokenStrategy || "PER_CHANNEL";
  const tokenEncryptionEnabled = !!webhookInfo?.tokenEncryptionEnabled;

  const fbCount = channels.filter((c) => c.platform === "FACEBOOK").length;
  const waCount = channels.filter((c) => c.platform === "WHATSAPP").length;
  const igCount = channels.filter((c) => c.platform === "INSTAGRAM").length;
  const activeCount = channels.filter((c) => c.isActive).length;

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

      {/* Header & Breadcrumb */}
      <div>
        <div className="flex items-center gap-2 text-xs text-slate-500 font-medium mb-1">
          <span>Settings</span>
          <span>/</span>
          <span className="text-blue-600 font-semibold">
            {activeTab === "integrations"
              ? "Integrations & Channels"
              : activeTab === "store"
              ? "Store Profile"
              : activeTab === "autoreply"
              ? "Auto-Reply & AI Bots"
              : activeTab === "tracking"
              ? "Tracking & Data Layer"
              : activeTab === "fraud"
              ? "Fraud Guard & Conditional COD"
              : "Security & API"}
          </span>
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black tracking-tight text-slate-900">Merchant Settings</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Manage your social channels, webhook endpoints, courier APIs, and store credentials.
            </p>
          </div>

          {activeTab === "integrations" && (
            <div className="flex items-center gap-2.5">
              <button
                onClick={() => refetchChannels()}
                disabled={isRefetching}
                className="p-2.5 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-700 transition-all"
                title="Refresh channels"
              >
                <RefreshCw className={`w-4 h-4 ${isRefetching ? "animate-spin text-blue-600" : ""}`} />
              </button>
              <button
                onClick={() => setShowGuide(!showGuide)}
                className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-semibold transition-all"
              >
                <HelpCircle className="w-4 h-4 text-blue-600" />
                <span>Meta Guide</span>
              </button>
              <button
                onClick={() => setIsConnectModalOpen(true)}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-md shadow-blue-600/20 transition-all"
              >
                <Plus className="w-4 h-4" />
                <span>Connect Channel</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Tab Selector */}
      <div className="flex border-b border-slate-200 text-xs font-bold">
        <button
          onClick={() => setActiveTab("integrations")}
          className={`flex items-center gap-2 pb-3 px-4 border-b-2 transition-all ${
            activeTab === "integrations"
              ? "border-blue-600 text-blue-600"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <Share2 className="w-4 h-4" />
          <span>Integrations &amp; Channels</span>
          <span className="px-1.5 py-0.2 rounded-full bg-blue-50 text-blue-700 text-[10px]">
            {channels.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab("store")}
          className={`flex items-center gap-2 pb-3 px-4 border-b-2 transition-all ${
            activeTab === "store"
              ? "border-blue-600 text-blue-600"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <Store className="w-4 h-4" />
          <span>Store Profile</span>
        </button>

        <button
          onClick={() => setActiveTab("autoreply")}
          className={`flex items-center gap-2 pb-3 px-4 border-b-2 transition-all ${
            activeTab === "autoreply"
              ? "border-blue-600 text-blue-600"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <Bot className="w-4 h-4" />
          <span>Auto-Reply &amp; AI Bots</span>
          <span className="px-1.5 py-0.2 rounded-full bg-blue-50 text-blue-700 text-[10px]">
            Smart
          </span>
        </button>

        <button
          onClick={() => setActiveTab("security")}
          className={`flex items-center gap-2 pb-3 px-4 border-b-2 transition-all ${
            activeTab === "security"
              ? "border-blue-600 text-blue-600"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <ShieldCheck className="w-4 h-4" />
          <span>Webhooks &amp; API Keys</span>
        </button>

        <button
          onClick={() => setActiveTab("tracking")}
          className={`flex items-center gap-2 pb-3 px-4 border-b-2 transition-all ${
            activeTab === "tracking"
              ? "border-blue-600 text-blue-600"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <BarChart2 className="w-4 h-4" />
          <span>Data Layer &amp; GA4 CAPI</span>
          <span className="px-1.5 py-0.2 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold">
            Live
          </span>
        </button>

        <button
          onClick={() => setActiveTab("fraud")}
          className={`flex items-center gap-2 pb-3 px-4 border-b-2 transition-all ${
            activeTab === "fraud"
              ? "border-blue-600 text-blue-600"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <ShieldAlert className="w-4 h-4" />
          <span>Fraud Guard &amp; COD Lock</span>
          <span className="px-1.5 py-0.2 rounded-full bg-rose-50 text-rose-700 text-[10px] font-bold">
            Protection
          </span>
        </button>
      </div>

      {/* TAB 1: INTEGRATIONS & CHANNELS */}
      {activeTab === "integrations" && (
        <div className="space-y-6">
          {/* Quick Stats Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-sm flex items-center justify-between">
              <div>
                <div className="text-[11px] font-medium text-slate-500">Connected Channels</div>
                <div className="text-2xl font-black text-slate-900 mt-0.5">{channels.length}</div>
                <div className="text-[10px] text-emerald-600 font-semibold mt-1 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  <span>{activeCount} active &amp; receiving orders</span>
                </div>
              </div>
              <div className="h-11 w-11 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
                <Share2 className="w-5 h-5" />
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-sm flex items-center justify-between">
              <div>
                <div className="text-[11px] font-medium text-slate-500">Facebook Messenger Pages</div>
                <div className="text-2xl font-black text-slate-900 mt-0.5">{fbCount}</div>
                <div className="text-[10px] text-slate-400 font-medium mt-1">Inbound Chat Parser Active</div>
              </div>
              <div className="h-11 w-11 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold">
                <Globe className="w-5 h-5" />
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-sm flex items-center justify-between">
              <div>
                <div className="text-[11px] font-medium text-slate-500">WhatsApp Cloud API</div>
                <div className="text-2xl font-black text-slate-900 mt-0.5">{waCount}</div>
                <div className="text-[10px] text-slate-400 font-medium mt-1">Cloud API Webhook Mapped</div>
              </div>
              <div className="h-11 w-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
                <Radio className="w-5 h-5" />
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-sm flex items-center justify-between">
              <div>
                <div className="text-[11px] font-medium text-slate-500">Instagram Messaging</div>
                <div className="text-2xl font-black text-slate-900 mt-0.5">{igCount}</div>
                <div className="text-[10px] text-slate-400 font-medium mt-1">Direct Message Parser Active</div>
              </div>
              <div className="h-11 w-11 rounded-xl bg-pink-50 text-pink-600 flex items-center justify-center font-bold">
                <Share2 className="w-5 h-5" />
              </div>
            </div>
          </div>

          {/* Meta Developer Portal Setup Box */}
          <div className="p-5 rounded-2xl bg-gradient-to-r from-slate-900 to-slate-800 text-white shadow-lg space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="h-8 w-8 rounded-lg bg-blue-500/20 text-blue-400 flex items-center justify-center">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-white">Meta Developer Portal Webhook Gateway</h2>
                  <p className="text-[11px] text-slate-400">
                    Paste these two values in your Meta App &gt; Webhooks configuration.
                  </p>
                </div>
              </div>

              <a
                href="https://developers.facebook.com/apps/"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs text-blue-400 hover:text-blue-300 font-semibold"
              >
                <span>Meta Developer Dashboard</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
              {/* Webhook Callback URL */}
              <div className="p-3 bg-slate-800/80 rounded-xl border border-slate-700 flex items-center justify-between gap-2">
                <div className="truncate">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Callback URL (GET / POST)
                  </div>
                  <div className="font-mono text-xs text-slate-200 truncate mt-0.5" title={callbackUrl}>
                    {callbackUrl}
                  </div>
                </div>
                <button
                  onClick={() => handleCopy(callbackUrl, "url")}
                  className="p-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-200 transition-all shrink-0"
                  title="Copy Callback URL"
                >
                  {copiedKey === "url" ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                </button>
              </div>

              {/* Verify Token Strategy (per-channel; global token never exposed) */}
              <div className="p-3 bg-slate-800/80 rounded-xl border border-slate-700">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Verify Token Strategy
                </div>
                <div className="font-mono text-xs text-slate-200 mt-0.5">{verifyTokenStrategy}</div>
                <p className="text-[10px] text-slate-400 mt-1.5 leading-relaxed">
                  Each channel has its own verify token for the Meta handshake — copy it from the channel table below.
                  The global system token is never exposed here.
                </p>
              </div>
            </div>
          </div>

          {/* Expandable Step-by-Step Setup Guide */}
          {showGuide && (
            <div className="p-5 rounded-2xl bg-white border border-blue-200 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <HelpCircle className="w-4 h-4 text-blue-600" />
                  <span>Meta Platform Setup Instructions</span>
                </h3>
                <button
                  onClick={() => setShowGuide(false)}
                  className="text-xs font-semibold text-slate-400 hover:text-slate-600"
                >
                  Close Guide
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-slate-600">
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2">
                  <div className="font-bold text-slate-900 flex items-center gap-1.5">
                    <span className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center text-[10px]">
                      1
                    </span>
                    <span>Facebook Messenger Integration</span>
                  </div>
                  <ol className="list-decimal list-inside space-y-1 text-slate-600 pl-1 leading-relaxed">
                    <li>Go to your Facebook Page &gt; Settings &gt; Page Transparency to find your <strong>Page ID</strong>.</li>
                    <li>In Meta Developer Portal, go to <strong>Messenger &gt; Settings</strong> and generate a <strong>Page Access Token</strong>.</li>
                    <li>Subscribe to <code>messages</code> and <code>messaging_postbacks</code> webhook fields.</li>
                    <li>Click <strong>Connect Channel</strong> and enter your Page ID and Token.</li>
                  </ol>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2">
                  <div className="font-bold text-slate-900 flex items-center gap-1.5">
                    <span className="w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center text-[10px]">
                      2
                    </span>
                    <span>WhatsApp Cloud API Integration</span>
                  </div>
                  <ol className="list-decimal list-inside space-y-1 text-slate-600 pl-1 leading-relaxed">
                    <li>In Meta Developer Portal, copy the <strong>Phone Number ID</strong> from WhatsApp &gt; API Setup.</li>
                    <li>In Meta Business Manager &gt; System Users, generate a permanent token with <code>whatsapp_business_messaging</code>.</li>
                    <li>In WhatsApp &gt; Configuration, subscribe to <code>messages</code> webhook.</li>
                    <li>Click <strong>Connect Channel</strong> and enter your Phone Number ID and System Token.</li>
                  </ol>
                </div>
              </div>
            </div>
          )}

          {/* Connected Channels Table */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between">
              <div className="font-bold text-sm text-slate-900">Registered Merchant Channels</div>
              <div className="text-xs text-slate-500 font-medium">
                {channels.length} {channels.length === 1 ? "channel" : "channels"} active
              </div>
            </div>

            {isChannelsLoading ? (
              <div className="p-12 text-center">
                <div className="h-8 w-8 animate-spin rounded-full border-4 border-blue-600 border-t-transparent mx-auto mb-3" />
                <p className="text-xs text-slate-500 font-medium">Loading connected channels...</p>
              </div>
            ) : channels.length === 0 ? (
              <div className="p-12 text-center space-y-3">
                <div className="h-12 w-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
                  <Share2 className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">No channels connected yet</h3>
                  <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1">
                    Connect your Facebook Page or WhatsApp Cloud API number to start automating order intake.
                  </p>
                </div>
                <button
                  onClick={() => setIsConnectModalOpen(true)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-all shadow-sm"
                >
                  <Plus className="w-4 h-4" />
                  <span>Connect First Channel</span>
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50/80 text-slate-500 border-b border-slate-100 font-semibold uppercase text-[10px] tracking-wider">
                    <tr>
                      <th className="py-3 px-4">Platform</th>
                      <th className="py-3 px-4">Page / Phone ID</th>
                      <th className="py-3 px-4">Access Token</th>
                      <th className="py-3 px-4">Verify Token</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4">Connected At</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {channels.map((channel) => (
                      <tr key={channel.id} className="hover:bg-slate-50/60 transition-colors">
                        {/* Platform */}
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-2.5">
                            <div
                              className={`h-8 w-8 rounded-lg flex items-center justify-center font-bold text-white shrink-0 ${
                                channel.platform === "FACEBOOK"
                                  ? "bg-blue-600"
                                  : channel.platform === "WHATSAPP"
                                  ? "bg-emerald-600"
                                  : "bg-pink-600"
                              }`}
                            >
                              {channel.platform === "FACEBOOK" ? "F" : channel.platform === "WHATSAPP" ? "W" : "I"}
                            </div>
                            <div>
                              <div className="font-bold text-slate-900">
                                {channel.platform === "FACEBOOK"
                                  ? "Facebook Messenger"
                                  : channel.platform === "WHATSAPP"
                                  ? "WhatsApp Cloud API"
                                  : "Instagram Direct"}
                              </div>
                              <div className="text-[10px] text-slate-400 font-mono">
                                {channel.platform}
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* Platform Page ID */}
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-slate-800 bg-slate-100 px-2.5 py-1 rounded-md text-[11px]">
                              {channel.platformPageId}
                            </span>
                            <button
                              onClick={() => handleCopy(channel.platformPageId, channel.id)}
                              className="text-slate-400 hover:text-slate-700 transition-colors"
                              title="Copy ID"
                            >
                              {copiedKey === channel.id ? (
                                <Check className="w-3.5 h-3.5 text-emerald-600" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        </td>

                        {/* Masked Token + health */}
                        <td className="py-3.5 px-4">
                          <div className="font-mono text-slate-500">{channel.maskedToken}</div>
                          <div className="mt-1 flex items-center gap-1.5">
                            <span
                              className={`px-1.5 py-0.5 rounded text-[9px] font-bold border ${
                                channel.tokenValidationStatus === "VALID"
                                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                  : channel.tokenValidationStatus === "INVALID" ||
                                    channel.tokenValidationStatus === "EXPIRED" ||
                                    channel.tokenValidationStatus === "MISSING"
                                  ? "bg-rose-50 text-rose-700 border-rose-200"
                                  : "bg-slate-100 text-slate-600 border-slate-200"
                              }`}
                            >
                              {channel.tokenValidationStatus || "UNKNOWN"}
                            </span>
                            {channel.tokenEncrypted && (
                              <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                                ENCRYPTED
                              </span>
                            )}
                          </div>
                          {channel.lastWebhookAt && (
                            <div className="text-[9px] text-slate-400 mt-1">
                              Last webhook:{" "}
                              {new Date(channel.lastWebhookAt).toLocaleString("en-GB", {
                                day: "2-digit",
                                month: "short",
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </div>
                          )}
                        </td>

                        {/* Per-channel Verify Token */}
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-1.5">
                            <span
                              className="font-mono text-slate-500 truncate max-w-[140px]"
                              title={channel.webhookVerifyToken}
                            >
                              {channel.webhookVerifyToken}
                            </span>
                            <button
                              onClick={() => handleCopy(channel.webhookVerifyToken, `vt-${channel.id}`)}
                              className="text-slate-400 hover:text-slate-700 transition-colors"
                              title="Copy verify token"
                            >
                              {copiedKey === `vt-${channel.id}` ? (
                                <Check className="w-3.5 h-3.5 text-emerald-600" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        </td>

                        {/* Status Badge */}
                        <td className="py-3.5 px-4">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold ${
                              channel.isActive
                                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                : "bg-slate-100 text-slate-600 border border-slate-200"
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                channel.isActive ? "bg-emerald-500 animate-pulse" : "bg-slate-400"
                              }`}
                            />
                            {channel.isActive ? "Active (Receiving)" : "Inactive"}
                          </span>
                        </td>

                        {/* Connected At */}
                        <td className="py-3.5 px-4 text-slate-500">
                          {channel.createdAt
                            ? new Date(channel.createdAt).toLocaleDateString("en-GB", {
                                day: "2-digit",
                                month: "short",
                                year: "numeric",
                              })
                            : "—"}
                        </td>

                        {/* Actions */}
                        <td className="py-3.5 px-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {/* Validate Token (provider-side) */}
                            <button
                              onClick={() => validateMutation.mutate(channel.id)}
                              disabled={validateMutation.isPending}
                              className="p-1.5 rounded-lg border border-blue-200 text-blue-700 hover:bg-blue-50 transition-all"
                              title="Validate token with provider (Graph API)"
                            >
                              <ShieldCheck className="w-3.5 h-3.5" />
                            </button>

                            {/* Rotate Token */}
                            <button
                              onClick={() => {
                                setRotateChannel(channel);
                                setRotateTokenValue("");
                                setRotateValidate(true);
                              }}
                              className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:text-blue-600 hover:border-blue-200 hover:bg-blue-50 transition-all"
                              title="Rotate access token"
                            >
                              <Key className="w-3.5 h-3.5" />
                            </button>

                            {/* Audit History */}
                            <button
                              onClick={() => setAuditChannel(channel)}
                              className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-all"
                              title="Channel audit history"
                            >
                              <History className="w-3.5 h-3.5" />
                            </button>

                            {/* Toggle Active Button */}
                            <button
                              onClick={() =>
                                toggleMutation.mutate({
                                  id: channel.id,
                                  isActive: !channel.isActive,
                                })
                              }
                              disabled={toggleMutation.isPending}
                              className={`p-1.5 rounded-lg border transition-all ${
                                channel.isActive
                                  ? "border-amber-200 text-amber-700 hover:bg-amber-50"
                                  : "border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                              }`}
                              title={channel.isActive ? "Pause Integration" : "Activate Integration"}
                            >
                              <Power className="w-3.5 h-3.5" />
                            </button>

                            {/* Disconnect Button */}
                            {deleteConfirmId === channel.id ? (
                              <div className="flex items-center gap-1 bg-rose-50 p-1 rounded-lg border border-rose-200">
                                <button
                                  onClick={() => deleteMutation.mutate(channel.id)}
                                  disabled={deleteMutation.isPending}
                                  className="px-2 py-0.5 rounded bg-rose-600 text-white text-[10px] font-bold hover:bg-rose-700 transition-all"
                                >
                                  Confirm
                                </button>
                                <button
                                  onClick={() => setDeleteConfirmId(null)}
                                  className="px-1.5 py-0.5 rounded text-slate-600 hover:bg-slate-200 text-[10px]"
                                >
                                  ✕
                                </button>
                              </div>
                            ) : (
                              <button
                                onClick={() => setDeleteConfirmId(channel.id)}
                                className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:text-rose-600 hover:border-rose-200 hover:bg-rose-50 transition-all"
                                title="Disconnect Channel"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: STORE PROFILE */}
      {activeTab === "store" && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6 space-y-6 text-xs">
          <div className="border-b border-slate-100 pb-4">
            <h2 className="text-sm font-bold text-slate-900">Store Information</h2>
            <p className="text-slate-500 text-[11px] mt-0.5">Primary merchant profile details used across invoices and notifications.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Store / Business Name</label>
              <input
                type="text"
                disabled
                defaultValue="Demo Fashion House BD"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-700 font-semibold"
              />
              <p className="text-[10px] text-slate-400 mt-1">Tenant ID: <span className="font-mono">{user?.tenantId || "e1f2a3b4-5678-90ab-cdef-1234567890ab"}</span></p>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Primary Operations Email</label>
              <input
                type="email"
                disabled
                defaultValue={user?.email || "admin@demofashion.com"}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-700 font-semibold"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Default Base Currency</label>
              <input
                type="text"
                disabled
                defaultValue="BDT (৳ Bangladeshi Taka)"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-700 font-semibold"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Logistics Primary City</label>
              <input
                type="text"
                disabled
                defaultValue="Dhaka, Bangladesh"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-700 font-semibold"
              />
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: WEBHOOKS & SECURITY */}
      {activeTab === "security" && (
        <div className="space-y-6 text-xs">
          {/* Webhook Endpoints Directory */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6 space-y-4">
            <div className="border-b border-slate-100 pb-3">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Terminal className="w-4 h-4 text-blue-600" />
                <span>Omnichannel Webhook Endpoints Directory</span>
              </h2>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Centralized gateway URLs used by third-party services to deliver live events.
              </p>
            </div>

            <div className="space-y-3">
              {/* Meta Webhook */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="font-bold text-slate-900 flex items-center gap-2">
                    <span className="px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 text-[10px] font-mono font-bold">POST</span>
                    <span>Meta Messenger &amp; WhatsApp Webhook</span>
                  </div>
                  <div className="font-mono text-slate-600 text-[11px] mt-1">{callbackUrl}</div>
                </div>
                <button
                  onClick={() => handleCopy(callbackUrl, "meta-ep")}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 font-semibold flex items-center gap-1.5 shrink-0"
                >
                  {copiedKey === "meta-ep" ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>Copy</span>
                </button>
              </div>

              {/* MFS Android SMS */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="font-bold text-slate-900 flex items-center gap-2">
                    <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-mono font-bold">POST</span>
                    <span>Android MFS SMS Listener Gateway</span>
                  </div>
                  <div className="font-mono text-slate-600 text-[11px] mt-1">{mfsWebhookUrl}</div>
                </div>
                <button
                  onClick={() => handleCopy(mfsWebhookUrl, "mfs-ep")}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 font-semibold flex items-center gap-1.5 shrink-0"
                >
                  {copiedKey === "mfs-ep" ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>Copy</span>
                </button>
              </div>

              {/* Courier Webhook */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="font-bold text-slate-900 flex items-center gap-2">
                    <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-mono font-bold">POST</span>
                    <span>Couriers Tracking Callback (Steadfast, Pathao, RedX)</span>
                  </div>
                  <div className="font-mono text-slate-600 text-[11px] mt-1">{courierWebhookUrl}</div>
                </div>
                <button
                  onClick={() => handleCopy(courierWebhookUrl, "courier-ep")}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 font-semibold flex items-center gap-1.5 shrink-0"
                >
                  {copiedKey === "courier-ep" ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>Copy</span>
                </button>
              </div>

              {/* POS Sync */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="font-bold text-slate-900 flex items-center gap-2">
                    <span className="px-1.5 py-0.5 rounded bg-purple-100 text-purple-800 text-[10px] font-mono font-bold">POST</span>
                    <span>Offline POS Counter Sync Gateway</span>
                  </div>
                  <div className="font-mono text-slate-600 text-[11px] mt-1">{posSyncUrl}</div>
                </div>
                <button
                  onClick={() => handleCopy(posSyncUrl, "pos-ep")}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 font-semibold flex items-center gap-1.5 shrink-0"
                >
                  {copiedKey === "pos-ep" ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>Copy</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: AUTO-REPLY & AI ENGINE */}
      {activeTab === "autoreply" && (
        <div className="space-y-6">
          {/* Engine Status Banner */}
          <div className="p-6 rounded-2xl bg-gradient-to-r from-blue-900 via-indigo-900 to-slate-900 text-white shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full bg-blue-500/20 text-blue-300 font-mono text-[10px] font-bold uppercase tracking-wider border border-blue-400/30">
                  Real-time Messaging Pipeline
                </span>
                <span className={`w-2 h-2 rounded-full ${autoReplyEnabled ? "bg-emerald-400 animate-pulse" : "bg-slate-400"}`} />
              </div>
              <h2 className="text-xl font-black tracking-tight">AI &amp; Social Auto-Reply Engine</h2>
              <p className="text-xs text-slate-300 max-w-xl">
                Automatically respond to Facebook Messenger and WhatsApp messages. Prices and stock levels are always pulled directly from your verified database (Zero Hallucination).
              </p>
            </div>

            <div className="flex items-center gap-4 bg-white/10 backdrop-blur-md p-3.5 rounded-2xl border border-white/15">
              <div className="text-right">
                <div className="text-[11px] font-bold text-slate-200">Auto-Reply Status</div>
                <div className="text-xs text-slate-300">{autoReplyEnabled ? "Active & Responding" : "Engine Paused"}</div>
              </div>
              <button
                type="button"
                onClick={() => setAutoReplyEnabled(!autoReplyEnabled)}
                className={`w-12 h-6 rounded-full transition-colors relative flex items-center p-0.5 ${
                  autoReplyEnabled ? "bg-emerald-500" : "bg-slate-600"
                }`}
              >
                <div
                  className={`w-5 h-5 rounded-full bg-white shadow-md transform transition-transform ${
                    autoReplyEnabled ? "translate-x-6" : "translate-x-0"
                  }`}
                />
              </button>
            </div>
          </div>

          {/* Mode Selection Cards */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-sm space-y-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Reply Strategy &amp; Matching Mode</h3>
              <p className="text-xs text-slate-500">Choose how customer inquiries are parsed and answered.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div
                onClick={() => setAutoReplyMode("HYBRID")}
                className={`p-4 rounded-xl border-2 cursor-pointer transition-all ${
                  autoReplyMode === "HYBRID"
                    ? "border-blue-600 bg-blue-50/40 shadow-sm"
                    : "border-slate-200 hover:border-slate-300 bg-white"
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="font-bold text-slate-900 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-blue-600" />
                    <span>Hybrid (Recommended)</span>
                  </div>
                  {autoReplyMode === "HYBRID" && <Check className="w-4 h-4 text-blue-600" />}
                </div>
                <p className="text-slate-600 text-[11px] leading-relaxed">
                  Fast regex matching for SKU, prices, and common Bengali queries. Falls back to smart conversational AI with strict DB price facts.
                </p>
              </div>

              <div
                onClick={() => setAutoReplyMode("RULE_BASED")}
                className={`p-4 rounded-xl border-2 cursor-pointer transition-all ${
                  autoReplyMode === "RULE_BASED"
                    ? "border-blue-600 bg-blue-50/40 shadow-sm"
                    : "border-slate-200 hover:border-slate-300 bg-white"
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="font-bold text-slate-900 flex items-center gap-1.5">
                    <Sliders className="w-4 h-4 text-slate-700" />
                    <span>Rule &amp; Template</span>
                  </div>
                  {autoReplyMode === "RULE_BASED" && <Check className="w-4 h-4 text-blue-600" />}
                </div>
                <p className="text-slate-600 text-[11px] leading-relaxed">
                  Ultra-fast deterministic template matching. Zero AI token latency. Responds when exact keywords or SKUs match.
                </p>
              </div>

              <div
                onClick={() => setAutoReplyMode("AI_RAG")}
                className={`p-4 rounded-xl border-2 cursor-pointer transition-all ${
                  autoReplyMode === "AI_RAG"
                    ? "border-blue-600 bg-blue-50/40 shadow-sm"
                    : "border-slate-200 hover:border-slate-300 bg-white"
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="font-bold text-slate-900 flex items-center gap-1.5">
                    <Bot className="w-4 h-4 text-purple-600" />
                    <span>AI Reasoning</span>
                  </div>
                  {autoReplyMode === "AI_RAG" && <Check className="w-4 h-4 text-blue-600" />}
                </div>
                <p className="text-slate-600 text-[11px] leading-relaxed">
                  Processes full conversational context in Bengali and English. Always fetches real-time price &amp; variant data directly from SQL.
                </p>
              </div>
            </div>
          </div>

          {/* Response Message Templates */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-sm space-y-6">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Message Templates</h3>
              <p className="text-xs text-slate-500">
                Customize automated responses for greetings, product quotes, out of stock, and human handoff.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
              {/* Welcome Message */}
              <div className="space-y-1.5">
                <label className="block font-bold text-slate-700">Greeting / Welcome Message</label>
                <textarea
                  rows={3}
                  value={welcomeMessage}
                  onChange={(e) => setWelcomeMessage(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 text-slate-800 font-sans"
                  placeholder="Sent when customer initiates chat with salam or greeting..."
                />
                <p className="text-[10px] text-slate-400">Triggered on greetings like "Salam", "Hi", "Hello", "কেমন আছেন".</p>
              </div>

              {/* Product Match Template */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="block font-bold text-slate-700">Product Quote &amp; Details Template</label>
                  <div className="flex gap-1 text-[9px] font-mono text-blue-600">
                    <span>{"{{title}}"}</span>
                    <span>{"{{price}}"}</span>
                    <span>{"{{sizes}}"}</span>
                    <span>{"{{stock}}"}</span>
                  </div>
                </div>
                <textarea
                  rows={3}
                  value={priceTemplate}
                  onChange={(e) => setPriceTemplate(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 text-slate-800 font-sans"
                  placeholder="Format for matched product price and sizes..."
                />
                <p className="text-[10px] text-slate-400">Placeholders are dynamically replaced with live catalog data.</p>
              </div>

              {/* Out of Stock Message */}
              <div className="space-y-1.5">
                <label className="block font-bold text-slate-700">Out of Stock Notification</label>
                <textarea
                  rows={3}
                  value={outOfStockMessage}
                  onChange={(e) => setOutOfStockMessage(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 text-slate-800 font-sans"
                  placeholder="Sent when product stock is 0..."
                />
                <p className="text-[10px] text-slate-400">Supports {"{{title}}"} placeholder.</p>
              </div>

              {/* Human Handoff Message */}
              <div className="space-y-1.5">
                <label className="block font-bold text-slate-700">Human Handoff Message</label>
                <textarea
                  rows={3}
                  value={handoffMessage}
                  onChange={(e) => setHandoffMessage(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 text-slate-800 font-sans"
                  placeholder="Sent when customer asks for a human agent..."
                />
                <p className="text-[10px] text-slate-400">Sent when customer asks "কথা বলতে চাই", "agent", or "human".</p>
              </div>
            </div>

            {/* Comment-to-Inbox Automation (Meta Feed & Organic Reach Engine) */}
            <div className="p-5 rounded-2xl bg-gradient-to-r from-blue-50/70 via-indigo-50/40 to-slate-50 border border-blue-200/80 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-full bg-blue-600 text-white font-mono text-[9px] font-bold uppercase tracking-wider">
                      Meta Algorithm Booster
                    </span>
                    <span className="text-xs font-bold text-slate-800">Comment-to-Inbox Automation</span>
                  </div>
                  <p className="text-xs text-slate-600">
                    When someone comments on your Facebook page sale post (e.g. "Price?", "দাম কত"), instantly reply publicly to double post comments (boosting organic feed reach) and send a private Messenger quote.
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-xs font-bold text-slate-700">
                    {commentReplyEnabled ? "Active & Replying" : "Disabled"}
                  </span>
                  <button
                    type="button"
                    onClick={() => setCommentReplyEnabled(!commentReplyEnabled)}
                    className={`w-11 h-6 rounded-full transition-colors relative flex items-center p-0.5 ${
                      commentReplyEnabled ? "bg-blue-600" : "bg-slate-300"
                    }`}
                  >
                    <div
                      className={`w-5 h-5 rounded-full bg-white shadow-md transform transition-transform ${
                        commentReplyEnabled ? "translate-x-5" : "translate-x-0"
                      }`}
                    />
                  </button>
                </div>
              </div>

              {commentReplyEnabled && (
                <div className="space-y-1.5 pt-2 border-t border-blue-100">
                  <label className="block font-bold text-slate-700 text-xs">
                    Public Facebook Comment Reply Template
                  </label>
                  <input
                    type="text"
                    value={publicCommentTemplate}
                    onChange={(e) => setPublicCommentTemplate(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 text-slate-800 text-xs font-sans"
                    placeholder="ধন্যবাদ @[name]! বিস্তারিত তথ্য ইনবক্সে পাঠানো হয়েছে..."
                  />
                  <p className="text-[10px] text-slate-500">
                    This public comment is posted under the customer's comment immediately, triggering Meta's algorithm to treat your post as trending.
                  </p>
                </div>
              )}
            </div>

            {/* Business FAQs & Self AI Training Knowledge Base (Presswayy Style) */}
            <div className="p-6 rounded-2xl bg-white border border-slate-200/90 shadow-sm space-y-6">
              <div className="border-b border-slate-100 pb-4">
                <div className="flex items-center gap-2 mb-1">
                  <span className="px-2.5 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200 font-mono text-[10px] font-bold uppercase tracking-wider">
                    Self AI Knowledge Training
                  </span>
                  <span className="text-sm font-bold text-slate-900">
                    Business FAQs &amp; Store Knowledge Base
                  </span>
                </div>
                <p className="text-xs text-slate-500">
                  Train your AI bot on your business policies, delivery timelines, return policies, showroom address, and custom questions. Zero hallucination guarantee.
                </p>
              </div>

              {/* AI Persona Tone */}
              <div className="space-y-3">
                <label className="block font-bold text-slate-700 text-xs">
                  AI Persona &amp; Tone of Voice (কথোপকথনের ধরন)
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <button
                    type="button"
                    onClick={() => setAiTone("FRIENDLY")}
                    className={`p-3.5 rounded-xl border text-left transition-all ${
                      aiTone === "FRIENDLY"
                        ? "border-blue-600 bg-blue-50/50 shadow-sm ring-1 ring-blue-600"
                        : "border-slate-200 hover:border-slate-300 bg-white"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-bold text-xs text-slate-900 flex items-center gap-1.5">
                        <Heart className="w-3.5 h-3.5 text-rose-500" />
                        Friendly (বন্ধুসুলভ)
                      </span>
                      {aiTone === "FRIENDLY" && <Check className="w-4 h-4 text-blue-600" />}
                    </div>
                    <p className="text-[11px] text-slate-500">
                      "প্রিয় ভাইয়া/আপু" সম্বোধন করে আন্তরিকভাবে কথা বলবে। ফেসবুক পেজের জন্য সবচেয়ে কার্যকর।
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setAiTone("PROFESSIONAL")}
                    className={`p-3.5 rounded-xl border text-left transition-all ${
                      aiTone === "PROFESSIONAL"
                        ? "border-blue-600 bg-blue-50/50 shadow-sm ring-1 ring-blue-600"
                        : "border-slate-200 hover:border-slate-300 bg-white"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-bold text-xs text-slate-900 flex items-center gap-1.5">
                        <ShieldCheck className="w-3.5 h-3.5 text-indigo-500" />
                        Professional (মার্জিত)
                      </span>
                      {aiTone === "PROFESSIONAL" && <Check className="w-4 h-4 text-blue-600" />}
                    </div>
                    <p className="text-[11px] text-slate-500">
                      "সম্মানিত গ্রাহক" সম্বোধন করে কর্পোরেট বা প্রিমিয়াম ব্র্যান্ডের স্টাইলে উত্তর দেবে।
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setAiTone("DIRECT")}
                    className={`p-3.5 rounded-xl border text-left transition-all ${
                      aiTone === "DIRECT"
                        ? "border-blue-600 bg-blue-50/50 shadow-sm ring-1 ring-blue-600"
                        : "border-slate-200 hover:border-slate-300 bg-white"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-bold text-xs text-slate-900 flex items-center gap-1.5">
                        <Terminal className="w-3.5 h-3.5 text-emerald-500" />
                        Direct (সংক্ষিপ্ত ও সরাসরি)
                      </span>
                      {aiTone === "DIRECT" && <Check className="w-4 h-4 text-blue-600" />}
                    </div>
                    <p className="text-[11px] text-slate-500">
                      অতিরিক্ত সম্ভাষণ ছাড়া সরাসরি পয়েন্ট-টু-পয়েন্ট উত্তর দেবে। দ্রুত সেবা নিশ্চিত করে।
                    </p>
                  </button>
                </div>
              </div>

              {/* Standard Business Policies */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5 text-xs pt-2">
                {/* Delivery Timeline */}
                <div className="space-y-1.5">
                  <div className="flex items-center gap-1.5 font-bold text-slate-700">
                    <Truck className="w-4 h-4 text-blue-600" />
                    <span>ডেলিভারি সময় ও এলাকা (Delivery Timeline)</span>
                  </div>
                  <textarea
                    rows={4}
                    value={deliveryPolicy}
                    onChange={(e) => setDeliveryPolicy(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 text-slate-800 font-sans"
                    placeholder="যেমন: ঢাকা সিটিতে ২-৩ দিন এবং ঢাকার বাইরে ৩-৫ দিন..."
                  />
                  <p className="text-[10px] text-slate-400">
                    ট্রিগার: "কবে পাব", "কত দিন লাগবে", "ডেলিভারি কবে হবে", "কখন পাব"।
                  </p>
                </div>

                {/* Return Policy */}
                <div className="space-y-1.5">
                  <div className="flex items-center gap-1.5 font-bold text-slate-700">
                    <RotateCcw className="w-4 h-4 text-amber-600" />
                    <span>রিটার্ন ও এক্সচেঞ্জ পলিসি (Return Policy)</span>
                  </div>
                  <textarea
                    rows={4}
                    value={returnPolicy}
                    onChange={(e) => setReturnPolicy(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 text-slate-800 font-sans"
                    placeholder="যেমন: ডেলিভারি ম্যানের সামনে দেখে রিসিভ করতে পারবেন..."
                  />
                  <p className="text-[10px] text-slate-400">
                    ট্রিগার: "রিটার্ন", "এক্সচেঞ্জ", "চেক করে দেখা যাবে", "ফেরত"।
                  </p>
                </div>

                {/* Showroom Address */}
                <div className="space-y-1.5">
                  <div className="flex items-center gap-1.5 font-bold text-slate-700">
                    <MapPin className="w-4 h-4 text-emerald-600" />
                    <span>শোরুম / আউটলেট ঠিকানা (Store Address)</span>
                  </div>
                  <textarea
                    rows={4}
                    value={storeAddress}
                    onChange={(e) => setStoreAddress(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 text-slate-800 font-sans"
                    placeholder="যেমন: শপ নং ৪২, বসুন্ধরা সিটি, পান্থপথ, ঢাকা..."
                  />
                  <p className="text-[10px] text-slate-400">
                    ট্রিগার: "দোকান কোথায়", "শোরুম কোথায়", "লোকেশন", "ঠিকানা"।
                  </p>
                </div>
              </div>

              {/* Custom FAQs Training (Presswayy Style) */}
              <div className="pt-4 border-t border-slate-100 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h4 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                      <MessageSquare className="w-4 h-4 text-indigo-600" />
                      <span>Custom Q&amp;A FAQs (কাস্টম প্রশ্ন ও উত্তর ট্রেইনিং)</span>
                    </h4>
                    <p className="text-[11px] text-slate-500">
                      আপনার ব্যবসার নিজস্ব প্রশ্ন ও উত্তর যুক্ত করুন। গ্রাহক প্রশ্ন করলে AI সাথে সাথে এই উত্তর প্রদান করবে।
                    </p>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[10px] font-bold">
                    {customFaqs.length} FAQs Trained
                  </span>
                </div>

                {/* FAQ List */}
                {customFaqs.length > 0 && (
                  <div className="space-y-2.5">
                    {customFaqs.map((faq, idx) => (
                      <div
                        key={idx}
                        className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 flex flex-col sm:flex-row sm:items-start justify-between gap-3 text-xs"
                      >
                        <div className="space-y-1 flex-1">
                          <div className="font-bold text-slate-900 flex items-center gap-2">
                            <span className="w-5 h-5 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center text-[10px] font-black">
                              Q
                            </span>
                            <span>{faq.question}</span>
                          </div>
                          <div className="text-slate-600 pl-7 text-[11px] leading-relaxed">
                            {faq.answer}
                          </div>
                          {faq.keywords && faq.keywords.length > 0 && (
                            <div className="flex items-center gap-1.5 pl-7 pt-1 flex-wrap">
                              <span className="text-[10px] text-slate-400">Keywords:</span>
                              {faq.keywords.map((kw, kidx) => (
                                <span
                                  key={kidx}
                                  className="px-2 py-0.2 rounded-md bg-white border border-slate-200 text-slate-600 text-[10px]"
                                >
                                  {kw}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            setCustomFaqs(customFaqs.filter((_, i) => i !== idx));
                          }}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors shrink-0"
                          title="Delete FAQ"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {/* Add New FAQ Form */}
                <div className="p-4 rounded-xl bg-blue-50/40 border border-blue-200/60 space-y-3">
                  <div className="font-bold text-slate-800 text-xs flex items-center gap-1.5">
                    <Plus className="w-3.5 h-3.5 text-blue-600" />
                    <span>নতুন প্রশ্ন ও উত্তর শেখান (Add New FAQ)</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="space-y-1">
                      <label className="block text-[11px] font-semibold text-slate-700">
                        গ্রাহকের সম্ভাব্য প্রশ্ন (Question)
                      </label>
                      <input
                        type="text"
                        value={newFaqQuestion}
                        onChange={(e) => setNewFaqQuestion(e.target.value)}
                        placeholder="যেমন: ডেলিভারি চার্জ কত?"
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 text-slate-800 text-xs"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="block text-[11px] font-semibold text-slate-700">
                        ট্রিগার কী-ওয়ার্ড (Keywords, কমা দিয়ে আলাদা করুন)
                      </label>
                      <input
                        type="text"
                        value={newFaqKeywords}
                        onChange={(e) => setNewFaqKeywords(e.target.value)}
                        placeholder="যেমন: ডেলিভারি চার্জ, চার্জ কত, delivery charge"
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 text-slate-800 text-xs"
                      />
                    </div>
                  </div>

                  <div className="space-y-1 text-xs">
                    <label className="block text-[11px] font-semibold text-slate-700">
                      AI বটের উত্তর (Answer)
                    </label>
                    <textarea
                      rows={2}
                      value={newFaqAnswer}
                      onChange={(e) => setNewFaqAnswer(e.target.value)}
                      placeholder="যেমন: ঢাকার ভেতরে ডেলিভারি চার্জ ৬০ টাকা এবং ঢাকার বাইরে ১২০ টাকা।"
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 text-slate-800 text-xs"
                    />
                  </div>

                  <div className="flex justify-end pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        if (!newFaqQuestion.trim() || !newFaqAnswer.trim()) {
                          setNotification({
                            type: "error",
                            message: "অনুগ্রহ করে প্রশ্ন এবং উত্তর উভয়টি পূরণ করুন।",
                          });
                          return;
                        }
                        const keywords = newFaqKeywords
                          ? newFaqKeywords
                              .split(",")
                              .map((k) => k.trim())
                              .filter(Boolean)
                          : [];
                        setCustomFaqs([
                          ...customFaqs,
                          {
                            question: newFaqQuestion.trim(),
                            answer: newFaqAnswer.trim(),
                            keywords,
                          },
                        ]);
                        setNewFaqQuestion("");
                        setNewFaqAnswer("");
                        setNewFaqKeywords("");
                      }}
                      className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs transition-colors shadow-sm"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>যুক্ত করুন (Add FAQ)</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Save Button */}
            <div className="flex items-center justify-end pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() =>
                  saveAutoReplyMutation.mutate({
                    isEnabled: autoReplyEnabled,
                    replyMode: autoReplyMode,
                    mode: autoReplyMode,
                    welcomeMessage,
                    defaultPriceTemplate: priceTemplate,
                    outOfStockMessage,
                    humanHandoffMessage: handoffMessage,
                    commentReplyEnabled,
                    publicCommentTemplate,
                    deliveryPolicy,
                    returnPolicy,
                    storeAddress,
                    customFaqJson: JSON.stringify(customFaqs),
                    aiTone,
                  })
                }
                disabled={saveAutoReplyMutation.isPending}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-md shadow-blue-600/20 transition-all disabled:opacity-50"
              >
                {saveAutoReplyMutation.isPending ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Saving Settings...</span>
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    <span>Save Auto-Reply &amp; AI Knowledge Settings</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Meta Policy & Operational Notes */}
          <div className="p-5 rounded-2xl bg-amber-50/70 border border-amber-200/80 text-amber-900 text-xs space-y-2">
            <div className="flex items-center gap-2 font-bold text-amber-900">
              <Info className="w-4 h-4 text-amber-600 shrink-0" />
              <span>Meta 24-Hour Messaging Policy &amp; Developer Sandbox Notice</span>
            </div>
            <ul className="list-disc list-inside space-y-1 text-amber-800 text-[11px] pl-1 leading-relaxed">
              <li>
                <strong>24-Hour Standard Messaging Window:</strong> Responses sent within 24 hours of customer initiation use the standard <code className="bg-amber-100 px-1 rounded font-mono">RESPONSE</code> messaging type. After 24 hours, Meta prohibits automated marketing; manual staff replies use the <code className="bg-amber-100 px-1 rounded font-mono">HUMAN_AGENT</code> message tag.
              </li>
              <li>
                <strong>Meta App Development Mode:</strong> When your Meta App is in Development mode, outbound messages can only be received by users added as Admin, Developer, or Tester in your Meta App Dashboard.
              </li>
              <li>
                <strong>Going Live:</strong> To allow the auto-reply engine to respond to all general customers, switch the Meta App to <strong>Live Mode</strong> in <span className="font-mono">developers.facebook.com</span> after completing basic business verification.
              </li>
              <li>
                <strong>Anti-Loop &amp; Flood Guard:</strong> Outbound messages sent by your Page or bots automatically have echo protection and a 3-second per-sender cooldown to prevent message loops.
              </li>
            </ul>
          </div>
        </div>
      )}

      {/* TAB 5: DATA LAYER & GA4 CAPI */}
      {activeTab === "tracking" && (
        <div className="space-y-6">
          {/* Top Banner */}
          <div className="p-6 rounded-2xl bg-gradient-to-r from-emerald-950 via-teal-900 to-slate-900 text-white shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-mono text-[10px] font-bold uppercase tracking-wider border border-emerald-400/30">
                  Universal E-Commerce Tracking Engine
                </span>
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              </div>
              <h2 className="text-xl font-black tracking-tight">Data Layer &amp; GA4 / Meta CAPI Tracking</h2>
              <p className="text-xs text-slate-300 max-w-xl">
                Track 100% of e-commerce conversions even with iOS 14+ ad-blockers and Safari ITP. Uses server-to-server CAPI with SHA-256 hashed customer identifiers and event_id deduplication.
              </p>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => sendTestEventMutation.mutate()}
                disabled={sendTestEventMutation.isPending}
                className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-md shadow-emerald-600/30 transition-all flex items-center gap-2 disabled:opacity-50"
              >
                {sendTestEventMutation.isPending ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Sending Test Event...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    <span>Send Test Event</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Test Event Output Banner (if dispatched) */}
          {testEventResult && (
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold flex items-center gap-1.5 text-emerald-800">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  Live Test Event Dispatched Successfully
                </span>
                <span className="font-mono text-[10px] text-emerald-700">Event ID: {testEventResult.eventId}</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11px] pt-1">
                <div className="p-2.5 rounded-xl bg-white border border-emerald-150">
                  <span className="font-bold text-slate-700">Meta Conversions API: </span>
                  <span className="font-semibold text-emerald-700">{testEventResult.meta?.status}</span>
                  {testEventResult.meta?.eventsReceived !== undefined && (
                    <span className="text-slate-500"> ({testEventResult.meta.eventsReceived} event acknowledged by Meta Graph)</span>
                  )}
                </div>
                <div className="p-2.5 rounded-xl bg-white border border-emerald-150">
                  <span className="font-bold text-slate-700">GA4 Measurement Protocol: </span>
                  <span className="font-semibold text-emerald-700">{testEventResult.ga4?.status}</span>
                  {testEventResult.ga4?.httpStatus && (
                    <span className="text-slate-500"> (HTTP {testEventResult.ga4.httpStatus})</span>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Settings Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
            {/* Meta Conversions API Card */}
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6 space-y-4">
              <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-blue-600" />
                    Meta Pixel &amp; Conversions API (CAPI)
                  </h3>
                  <p className="text-slate-500 text-[11px] mt-0.5">
                    Server-to-Server tracking with SHA-256 customer data matching for Facebook Ads.
                  </p>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 text-[10px] font-bold">
                  High Priority
                </span>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Meta Pixel ID
                </label>
                <input
                  type="text"
                  placeholder="e.g. 104928374829102"
                  value={metaPixelId}
                  onChange={(e) => setMetaPixelId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 font-mono text-slate-800"
                />
                <p className="text-[10px] text-slate-400 mt-1">Found in Meta Events Manager &gt; Data Sources &gt; Settings.</p>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Meta Conversions API Token (System User Token)
                </label>
                <input
                  type="password"
                  placeholder="EAABwz..."
                  value={metaCapiToken}
                  onChange={(e) => setMetaCapiToken(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 font-mono text-slate-800"
                />
                <p className="text-[10px] text-slate-400 mt-1">
                  Generate in Events Manager &gt; Settings &gt; Conversions API &gt; Generate access token. Encrypted at rest.
                </p>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Meta Test Event Code (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. TEST12345"
                  value={metaTestEventCode}
                  onChange={(e) => setMetaTestEventCode(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 font-mono text-slate-800"
                />
                <p className="text-[10px] text-slate-400 mt-1">
                  Found in Meta Events Manager &gt; Test Events tab. Clear this when running live ads.
                </p>
              </div>
            </div>

            {/* Google Analytics 4 & GTM Card */}
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6 space-y-4">
              <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                    Google Analytics 4 &amp; GTM
                  </h3>
                  <p className="text-slate-500 text-[11px] mt-0.5">
                    GA4 Measurement Protocol Server-Side &amp; Tag Manager Container.
                  </p>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 text-[10px] font-bold">
                  Recommended
                </span>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  GA4 Measurement ID
                </label>
                <input
                  type="text"
                  placeholder="e.g. G-ABC123XYZ"
                  value={ga4MeasurementId}
                  onChange={(e) => setGa4MeasurementId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 font-mono text-slate-800"
                />
                <p className="text-[10px] text-slate-400 mt-1">Found in Google Analytics &gt; Admin &gt; Data Streams &gt; Stream Details.</p>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  GA4 Measurement Protocol API Secret
                </label>
                <input
                  type="password"
                  placeholder="e.g. xY789_kLmNpQ..."
                  value={ga4ApiSecret}
                  onChange={(e) => setGa4ApiSecret(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 font-mono text-slate-800"
                />
                <p className="text-[10px] text-slate-400 mt-1">
                  Found in Admin &gt; Data Streams &gt; Measurement Protocol API secrets &gt; Create.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    GTM Container ID
                  </label>
                  <input
                    type="text"
                    placeholder="GTM-XXXXXXX"
                    value={gtmContainerId}
                    onChange={(e) => setGtmContainerId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 font-mono text-slate-800"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    TikTok Pixel ID (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="C1234567890"
                    value={tiktokPixelId}
                    onChange={(e) => setTiktokPixelId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 font-mono text-slate-800"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Pipeline Toggles */}
          <div className="p-5 rounded-2xl bg-white border border-slate-200/80 shadow-sm space-y-4 text-xs">
            <h3 className="text-sm font-bold text-slate-900">Event Dispatching Policies</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label className="flex items-start gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 cursor-pointer hover:bg-slate-100/70 transition-all">
                <input
                  type="checkbox"
                  checked={isServerSideEnabled}
                  onChange={(e) => setIsServerSideEnabled(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                />
                <div>
                  <span className="font-bold text-slate-800 block">Server-Side CAPI Dispatching</span>
                  <span className="text-[11px] text-slate-500">
                    Immediately send purchase conversions directly from server on checkout or courier dispatch. Bypasses browser ad blockers with 100% accuracy.
                  </span>
                </div>
              </label>

              <label className="flex items-start gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 cursor-pointer hover:bg-slate-100/70 transition-all">
                <input
                  type="checkbox"
                  checked={isDataLayerEnabled}
                  onChange={(e) => setIsDataLayerEnabled(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                />
                <div>
                  <span className="font-bold text-slate-800 block">Universal DataLayer Integration</span>
                  <span className="text-[11px] text-slate-500">
                    Enables window.dataLayer and window.fbq client tracking script. Event ID deduplication prevents double-counting between browser &amp; server.
                  </span>
                </div>
              </label>
            </div>

            {/* Save Button */}
            <div className="flex items-center justify-end pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() =>
                  saveTrackingMutation.mutate({
                    ga4MeasurementId,
                    ga4ApiSecret,
                    gtmContainerId,
                    metaPixelId,
                    metaCapiToken,
                    metaTestEventCode,
                    tiktokPixelId,
                    isServerSideEnabled,
                    isDataLayerEnabled,
                  })
                }
                disabled={saveTrackingMutation.isPending}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md shadow-emerald-600/20 transition-all disabled:opacity-50"
              >
                {saveTrackingMutation.isPending ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Saving Configuration...</span>
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    <span>Save Tracking Configuration</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Universal DataLayer Snippet Box */}
          <div className="bg-slate-900 rounded-2xl p-6 text-white space-y-4 text-xs shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Terminal className="w-4 h-4 text-emerald-400" />
                  Universal DataLayer &amp; Meta Pixel Snippet
                </h3>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Paste this snippet inside the <code className="text-emerald-400">&lt;head&gt;</code> tag of your store or landing page.
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  const snippetText = trackingResponse?.snippet || `<!-- F-Commerce Universal Data Layer -->\n<script>\n  window.dataLayer = window.dataLayer || [];\n  function fcomTrack(event, payload) {\n    window.dataLayer.push({ event: event, ecommerce: payload });\n  }\n</script>`;
                  navigator.clipboard.writeText(snippetText);
                  setSnippetCopied(true);
                  setTimeout(() => setSnippetCopied(false), 2000);
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-all"
              >
                {snippetCopied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span className="text-emerald-400 font-bold">Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy Snippet</span>
                  </>
                )}
              </button>
            </div>

            <pre className="p-4 rounded-xl bg-black/60 font-mono text-[11px] text-emerald-300 overflow-x-auto max-h-60 border border-slate-800 leading-relaxed whitespace-pre-wrap">
              {trackingResponse?.snippet ||
                `<!-- Configure Pixel/GTM above to preview generated snippet -->`}
            </pre>

            <div className="text-[11px] text-slate-400 space-y-1">
              <p className="font-semibold text-slate-300">How Deduplication Works:</p>
              <p>
                When a customer orders, both browser DataLayer and backend CAPI fire with the identical <code className="text-emerald-400">event_id</code> (e.g. <code className="text-emerald-400">ord_12345</code>). Meta &amp; Google servers match the two events, preventing 2x count while capturing conversions blocked on browser level.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: FRAUD GUARD & CONDITIONAL COD */}
      {activeTab === "fraud" && (
        <div className="space-y-6">
          {/* Top Banner */}
          <div className="p-6 rounded-2xl bg-gradient-to-r from-rose-950 via-red-900 to-slate-900 text-white shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full bg-rose-500/20 text-rose-300 font-mono text-[10px] font-bold uppercase tracking-wider border border-rose-400/30">
                  RTO Reduction &amp; Anti-Fraud Engine
                </span>
                <span className={`w-2 h-2 rounded-full ${isConditionalCodEnabled ? "bg-emerald-400 animate-pulse" : "bg-slate-400"}`} />
              </div>
              <h2 className="text-xl font-black tracking-tight">Fake Order Shield &amp; Conditional COD Lock</h2>
              <p className="text-xs text-slate-300 max-w-xl">
                Stops courier charge losses from serial returners and fake orders. Automatically locks Cash On Delivery and requests delivery charge in advance via bKash/Nagad before dispatching to couriers.
              </p>
            </div>

            <div className="flex items-center gap-4 bg-white/10 backdrop-blur-md p-3.5 rounded-2xl border border-white/15">
              <div className="text-right">
                <div className="text-[11px] font-bold text-slate-200">COD Shield Status</div>
                <div className="text-xs text-slate-300">
                  {isConditionalCodEnabled ? "Active & Protected" : "Shield Disabled"}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsConditionalCodEnabled(!isConditionalCodEnabled)}
                className={`w-12 h-6.5 rounded-full p-1 transition-all ${
                  isConditionalCodEnabled ? "bg-emerald-500" : "bg-slate-600"
                }`}
              >
                <div
                  className={`w-4.5 h-4.5 rounded-full bg-white transition-all transform ${
                    isConditionalCodEnabled ? "translate-x-5.5" : "translate-x-0"
                  }`}
                />
              </button>
            </div>
          </div>

          {/* Settings Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
            {/* Card 1: Autonomous Locking Rules */}
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6 space-y-4">
              <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <ShieldAlert className="w-4 h-4 text-rose-600" />
                    Autonomous COD Locking Rules
                  </h3>
                  <p className="text-slate-500 text-[11px] mt-0.5">
                    Orders matching these criteria will have Cash On Delivery locked automatically.
                  </p>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 text-[10px] font-bold">
                  Fraud Defense
                </span>
              </div>

              {/* Rule 1: Past RTO Count */}
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Lock COD if Customer has Past RTO Returns (≥)
                </label>
                <input
                  type="number"
                  min="1"
                  value={lockCodOnRtoCount}
                  onChange={(e) => setLockCodOnRtoCount(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 font-mono text-slate-800"
                />
                <p className="text-[10px] text-slate-400 mt-1">
                  If customer returned 1 or more parcels previously, COD will be locked immediately.
                </p>
              </div>

              {/* Rule 2: Risk Score */}
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Lock COD if Customer Risk Score Exceeds (≥ /100)
                </label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={lockCodOnRiskScore}
                  onChange={(e) => setLockCodOnRiskScore(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 font-mono text-slate-800"
                />
                <p className="text-[10px] text-slate-400 mt-1">
                  Calculated dynamically from cancellations, fake orders, and courier return history.
                </p>
              </div>

              {/* Rule 3: High Order Value */}
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Lock COD for Large Orders Exceeding (৳)
                </label>
                <input
                  type="number"
                  min="500"
                  value={lockCodOnHighOrderValue}
                  onChange={(e) => setLockCodOnHighOrderValue(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 font-mono text-slate-800"
                />
                <p className="text-[10px] text-slate-400 mt-1">
                  High value carts require courier freight advance to ensure serious buyer intent.
                </p>
              </div>
            </div>

            {/* Card 2: Advance Courier Charges & Payment Details */}
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6 space-y-4">
              <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <Truck className="w-4 h-4 text-blue-600" />
                    Required Advance Charges &amp; MFS Accounts
                  </h3>
                  <p className="text-slate-500 text-[11px] mt-0.5">
                    Amounts requested from high-risk buyers and your receiving mobile wallets.
                  </p>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 text-[10px] font-bold">
                  MFS Payment
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Inside Dhaka Advance (৳)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={advanceChargeInsideDhaka}
                    onChange={(e) => setAdvanceChargeInsideDhaka(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 font-mono text-slate-800"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Outside Dhaka Advance (৳)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={advanceChargeOutsideDhaka}
                    onChange={(e) => setAdvanceChargeOutsideDhaka(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 font-mono text-slate-800"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  bKash Merchant / Personal Number
                </label>
                <input
                  type="text"
                  placeholder="e.g. 017XXXXXXXX"
                  value={bkashMerchantNumber}
                  onChange={(e) => setBkashMerchantNumber(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 font-mono text-slate-800"
                />
                <p className="text-[10px] text-slate-400 mt-1">
                  Included in the automated Messenger/WhatsApp payment instructions.
                </p>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Nagad Merchant / Personal Number
                </label>
                <input
                  type="text"
                  placeholder="e.g. 018XXXXXXXX"
                  value={nagadMerchantNumber}
                  onChange={(e) => setNagadMerchantNumber(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 font-mono text-slate-800"
                />
              </div>
            </div>
          </div>

          {/* Automated Messenger/WhatsApp Advance Prompt Template */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6 space-y-4 text-xs">
            <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Bot className="w-4 h-4 text-purple-600" />
                  Automated Advance Payment Message Template
                </h3>
                <p className="text-slate-500 text-[11px] mt-0.5">
                  Sent to customer's Facebook Messenger or WhatsApp automatically when COD is locked.
                </p>
              </div>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoSendAdvancePaymentPrompt}
                  onChange={(e) => setAutoSendAdvancePaymentPrompt(e.target.checked)}
                  className="rounded border-slate-300 text-rose-600 focus:ring-rose-500"
                />
                <span className="font-bold text-slate-700">Auto-Send on Order Lock</span>
              </label>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Prompt Message (Bengali &amp; English)
              </label>
              <textarea
                rows={5}
                value={advancePromptTemplate}
                onChange={(e) => setAdvancePromptTemplate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 font-mono text-xs text-slate-800 leading-relaxed"
              />
              <div className="flex flex-wrap gap-1.5 mt-2">
                <span className="text-[10px] text-slate-400 self-center mr-1">Available variables:</span>
                {["{{customerName}}", "{{orderNumber}}", "{{advanceAmount}}", "{{paymentMethods}}"].map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setAdvancePromptTemplate((prev) => `${prev} ${tag}`)}
                    className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-mono text-[10px] font-semibold transition"
                  >
                    + {tag}
                  </button>
                ))}
              </div>
            </div>

            {/* Save Button */}
            <div className="flex items-center justify-end pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() =>
                  saveFraudMutation.mutate({
                    isConditionalCodEnabled,
                    lockCodOnRtoCount,
                    lockCodOnRiskScore,
                    lockCodOnHighOrderValue,
                    advanceChargeInsideDhaka,
                    advanceChargeOutsideDhaka,
                    bkashMerchantNumber,
                    nagadMerchantNumber,
                    autoSendAdvancePaymentPrompt,
                    advancePromptTemplate,
                  })
                }
                disabled={saveFraudMutation.isPending}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-md shadow-rose-600/20 transition-all disabled:opacity-50"
              >
                {saveFraudMutation.isPending ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Saving Protection Rules...</span>
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    <span>Save Fraud &amp; COD Lock Settings</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Operational Policy Note */}
          <div className="p-5 rounded-2xl bg-slate-900 text-white space-y-3 text-xs shadow-xl">
            <h4 className="font-bold text-sm text-rose-400 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              Autonomous MFS Payment &amp; Courier Auto-Unlock Architecture
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-[11px] text-slate-300">
              <div className="p-3 rounded-xl bg-white/5 border border-white/10 space-y-1">
                <span className="font-bold text-white block">1. Instant COD Lock</span>
                <p>When high-risk buyer places an order, COD is locked and parcel booking to Steadfast/Pathao is blocked.</p>
              </div>
              <div className="p-3 rounded-xl bg-white/5 border border-white/10 space-y-1">
                <span className="font-bold text-white block">2. In-Chat Payment Prompt</span>
                <p>Bot immediately sends bKash/Nagad instructions with the exact required courier freight (৳70 or ৳130).</p>
              </div>
              <div className="p-3 rounded-xl bg-white/5 border border-white/10 space-y-1">
                <span className="font-bold text-white block">3. Autonomous Unlock</span>
                <p>When bKash/Nagad webhook matches sender phone &amp; amount, system confirms order and unlocks courier dispatch!</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Connect Channel Modal */}
      {isConnectModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-lg w-full p-6 space-y-5 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
                  <Share2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">Connect Social Channel</h3>
                  <p className="text-[11px] text-slate-500">Link Facebook Page or WhatsApp Cloud API</p>
                </div>
              </div>
              <button
                onClick={() => setIsConnectModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 font-bold text-sm"
              >
                ✕
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                connectMutation.mutate({
                  platform: selectedPlatform,
                  platformPageId,
                  pageAccessToken,
                  webhookVerifyToken: webhookVerifyToken || undefined,
                });
              }}
              className="space-y-4 text-xs"
            >
              {/* Platform Toggle */}
              <div>
                <label className="block font-bold text-slate-700 mb-1.5">Select Platform</label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedPlatform("FACEBOOK")}
                    className={`p-3 rounded-xl border flex items-center gap-2.5 font-bold transition-all ${
                      selectedPlatform === "FACEBOOK"
                        ? "border-blue-600 bg-blue-50/60 text-blue-700 shadow-sm"
                        : "border-slate-200 text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    <div className="h-6 w-6 rounded bg-blue-600 text-white flex items-center justify-center text-xs">
                      F
                    </div>
                    <span>Facebook</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedPlatform("WHATSAPP")}
                    className={`p-3 rounded-xl border flex items-center gap-2.5 font-bold transition-all ${
                      selectedPlatform === "WHATSAPP"
                        ? "border-emerald-600 bg-emerald-50/60 text-emerald-700 shadow-sm"
                        : "border-slate-200 text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    <div className="h-6 w-6 rounded bg-emerald-600 text-white flex items-center justify-center text-xs">
                      W
                    </div>
                    <span>WhatsApp</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedPlatform("INSTAGRAM")}
                    className={`p-3 rounded-xl border flex items-center gap-2.5 font-bold transition-all ${
                      selectedPlatform === "INSTAGRAM"
                        ? "border-pink-600 bg-pink-50/60 text-pink-700 shadow-sm"
                        : "border-slate-200 text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    <div className="h-6 w-6 rounded bg-pink-600 text-white flex items-center justify-center text-xs">
                      I
                    </div>
                    <span>Instagram</span>
                  </button>
                </div>
              </div>

              {/* Platform Page ID */}
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {selectedPlatform === "FACEBOOK"
                    ? "Facebook Page ID"
                    : selectedPlatform === "WHATSAPP"
                    ? "WhatsApp Phone Number ID"
                    : "Instagram Business Account ID"}
                  <span className="text-rose-500 ml-0.5">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder={
                    selectedPlatform === "FACEBOOK"
                      ? "e.g. 104928374829102"
                      : selectedPlatform === "WHATSAPP"
                      ? "e.g. 105938472819283"
                      : "e.g. 17841400000000000"
                  }
                  value={platformPageId}
                  onChange={(e) => setPlatformPageId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 font-mono text-slate-800"
                />
                <p className="text-[10px] text-slate-400 mt-1">
                  {selectedPlatform === "FACEBOOK"
                    ? "Located in Facebook Page Settings > Page Transparency."
                    : selectedPlatform === "WHATSAPP"
                    ? "Located in Meta Developer Portal > WhatsApp > API Setup."
                    : "Located in Meta Developer Portal > Instagram > Account details."}
                </p>
              </div>

              {/* Page Access Token */}
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Permanent Access Token
                  <span className="text-rose-500 ml-0.5">*</span>
                </label>
                <div className="relative">
                  <input
                    type={showAccessToken ? "text" : "password"}
                    required
                    placeholder="EAABwz..."
                    value={pageAccessToken}
                    onChange={(e) => setPageAccessToken(e.target.value)}
                    className="w-full px-3.5 py-2.5 pr-10 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 font-mono text-slate-800"
                  />
                  <button
                    type="button"
                    onClick={() => setShowAccessToken(!showAccessToken)}
                    className="absolute right-3 top-3 text-slate-400 hover:text-slate-600"
                    title={showAccessToken ? "Hide token" : "Show token"}
                  >
                    {showAccessToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <p className="text-[10px] text-slate-400 mt-1">
                  Required: <code>pages_messaging</code> (FB), <code>whatsapp_business_messaging</code> (WA), or{" "}
                  <code>instagram_manage_messages</code> (IG).{" "}
                  {tokenEncryptionEnabled
                    ? "Token will be encrypted (AES-256-GCM) at rest."
                    : "Warning: token encryption key is not configured on the server."}
                </p>
              </div>

              {/* Optional Webhook Verify Token */}
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Webhook Verify Token (Optional)
                </label>
                <input
                  type="text"
                  placeholder="auto-generated if left blank"
                  value={webhookVerifyToken}
                  onChange={(e) => setWebhookVerifyToken(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 font-mono text-slate-800"
                />
                <p className="text-[10px] text-slate-400 mt-1">
                  Leave blank to auto-generate a unique per-channel verify token. Copy it into the Meta App webhook
                  configuration for this channel.
                </p>
              </div>

              {/* Modal Actions */}
              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsConnectModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-600 font-bold hover:bg-slate-50 transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={connectMutation.isPending}
                  className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold shadow-md shadow-blue-600/20 transition-all flex items-center gap-2"
                >
                  {connectMutation.isPending ? (
                    <>
                      <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Connecting...</span>
                    </>
                  ) : (
                    <span>Save &amp; Connect Channel</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Rotate Token Modal */}
      {rotateChannel && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                  <Key className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">Rotate Access Token</h3>
                  <p className="text-[11px] text-slate-500 font-mono">
                    {rotateChannel.platform} · {rotateChannel.platformPageId}
                  </p>
                </div>
              </div>
              <button onClick={() => setRotateChannel(null)} className="text-slate-400 hover:text-slate-700 font-bold text-sm">
                ✕
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!rotateChannel) return;
                rotateMutation.mutate({
                  id: rotateChannel.id,
                  pageAccessToken: rotateTokenValue,
                  validateToken: rotateValidate,
                });
              }}
              className="space-y-4 text-xs"
            >
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  New Page Access Token
                  <span className="text-rose-500 ml-0.5">*</span>
                </label>
                <div className="relative">
                  <input
                    type={showRotateToken ? "text" : "password"}
                    required
                    placeholder="EAABwz..."
                    value={rotateTokenValue}
                    onChange={(e) => setRotateTokenValue(e.target.value)}
                    className="w-full px-3.5 py-2.5 pr-10 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 font-mono text-slate-800"
                  />
                  <button
                    type="button"
                    onClick={() => setShowRotateToken(!showRotateToken)}
                    className="absolute right-3 top-3 text-slate-400 hover:text-slate-600"
                  >
                    {showRotateToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <p className="text-[10px] text-slate-400 mt-1">
                  Stored with AES-256-GCM encryption at rest — plaintext is never persisted when the encryption key is
                  configured.
                </p>
              </div>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={rotateValidate}
                  onChange={(e) => setRotateValidate(e.target.checked)}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-600/20"
                />
                <span className="font-semibold text-slate-700">Validate with provider before saving (recommended)</span>
              </label>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setRotateChannel(null)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-600 font-bold hover:bg-slate-50 transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={rotateMutation.isPending}
                  className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold shadow-md shadow-blue-600/20 transition-all flex items-center gap-2"
                >
                  {rotateMutation.isPending ? (
                    <>
                      <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Rotating...</span>
                    </>
                  ) : (
                    <span>Rotate Token</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Audit History Modal */}
      {auditChannel && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-lg w-full p-6 space-y-4 max-h-[80vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 sticky top-0 bg-white">
              <div>
                <h3 className="text-base font-bold text-slate-900">Channel Audit History</h3>
                <p className="text-[11px] text-slate-500 font-mono">
                  {auditChannel.platform} · {auditChannel.platformPageId}
                </p>
              </div>
              <button onClick={() => setAuditChannel(null)} className="text-slate-400 hover:text-slate-700 font-bold text-sm">
                ✕
              </button>
            </div>

            {isAuditLoading ? (
              <div className="p-8 text-center">
                <div className="h-7 w-7 animate-spin rounded-full border-4 border-blue-600 border-t-transparent mx-auto mb-2" />
                <p className="text-xs text-slate-500">Loading audit trail...</p>
              </div>
            ) : (auditData || []).length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">No audit entries recorded for this channel yet.</div>
            ) : (
              <div className="space-y-2 text-xs">
                {(auditData || []).map((item: any) => (
                  <div key={item.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-800 font-mono text-[11px]">{item.action}</span>
                      <span className="text-[10px] text-slate-400">
                        {item.createdAt
                          ? new Date(item.createdAt).toLocaleString("en-GB", {
                              day: "2-digit",
                              month: "short",
                              year: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            })
                          : "—"}
                      </span>
                    </div>
                    {item.details?.message && <p className="text-[10px] text-slate-500 mt-1">{item.details.message}</p>}
                    {item.correlationId && <p className="text-[9px] text-slate-400 font-mono mt-1">cid: {item.correlationId}</p>}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

