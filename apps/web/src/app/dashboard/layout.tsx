"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { useTheme } from "@/lib/theme-context";
import { useLanguage } from "@/lib/language-context";
import { useBrandColor } from "@/lib/brand-color-context";
import { ColorSwitcherPill } from "@/components/storefront/color-switcher-pill";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { RoleGuard } from "@/components/role-guard";
import {
  LayoutDashboard,
  ShoppingCart,
  Boxes,
  Truck,
  CreditCard,
  BarChart3,
  Settings,
  MessageSquare,
  LogOut,
  Clock,
  Shield,
  Search,
  Bell,
  Plus,
  PackageCheck,
  Tag,
  Wallet,
  Star,
  Sun,
  Moon,
  Globe,
  Store,
  Sparkles,
} from "lucide-react";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { user, isLoading, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { language, toggleLanguage, t } = useLanguage();
  const { colorScheme } = useBrandColor();
  const router = useRouter();
  const pathname = usePathname();
  const [searchQuery, setSearchQuery] = useState("");
  const [lastSyncTime, setLastSyncTime] = useState<string>("");
  const [bellOpen, setBellOpen] = useState(false);

  useEffect(() => {
    setLastSyncTime(new Date().toLocaleTimeString());
    const interval = setInterval(() => {
      setLastSyncTime(new Date().toLocaleTimeString());
    }, 30_000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!isLoading && !user) {
      router.replace("/login");
    }
  }, [user, isLoading, router]);

  // Real notification data for the ops bell (pending orders + unmatched MFS receipts)
  const { data: pendingOrders } = useQuery({
    queryKey: ["notifications", "orders-pending"],
    queryFn: async () => {
      const res = await api.get("/orders", { params: { status: "PENDING", limit: 5 } });
      return res.data?.data || [];
    },
    enabled: !!user,
    refetchInterval: 30_000,
  });

  const { data: unmatchedMfs } = useQuery({
    queryKey: ["notifications", "mfs-unmatched"],
    queryFn: async () => {
      const res = await api.get("/mfs/transactions", { params: { status: "UNMATCHED", limit: 5 } });
      return res.data?.data || [];
    },
    enabled: !!user,
    refetchInterval: 30_000,
  });

  const notificationItems = [
    ...(pendingOrders || []).map((o: any) => ({
      id: `order-${o.id || o.Id}`,
      label: `Pending order ${o.orderNumber || o.OrderNumber}`,
      detail: `${o.customerName || o.CustomerName || "Customer"} · ৳${Number(o.codAmount ?? o.CodAmount ?? 0).toLocaleString()} COD`,
      href: "/dashboard/orders",
    })),
    ...(unmatchedMfs || []).map((t: any) => ({
      id: `mfs-${t.id || t.Id}`,
      label: `Unmatched ${t.gateway || t.Gateway} TrxID ${t.trxId || t.TrxId}`,
      detail: `৳${Number(t.amount ?? t.Amount ?? 0).toLocaleString()} from ${t.senderPhone || t.SenderPhone || "unknown"}`,
      href: "/dashboard/mfs",
    })),
  ].slice(0, 8);

  const notificationCount = notificationItems.length;

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;
    router.push(`/dashboard/orders?search=${encodeURIComponent(q)}`);
    setSearchQuery("");
  };

  if (isLoading || !user) {
    return (
      <div className="flex h-screen items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="text-center">
          <div
            className="h-8 w-8 animate-spin rounded-full border-4 mx-auto mb-3"
            style={{
              borderTopColor: "transparent",
              borderRightColor: colorScheme.primary,
              borderBottomColor: colorScheme.primary,
              borderLeftColor: colorScheme.primary,
            }}
          />
          <p className="text-xs text-slate-500 font-medium">Hydrating merchant operations session...</p>
        </div>
      </div>
    );
  }

  // Client-side RBAC view restrictions
  const allNavItems = [
    { label: "Overview", href: "/dashboard", icon: LayoutDashboard, roles: ["OWNER", "ADMIN", "OPS", "STAFF"] },
    { label: "Orders & Risk", href: "/dashboard/orders", icon: ShoppingCart, roles: ["OWNER", "ADMIN", "OPS", "STAFF"] },
    { label: "Incomplete Orders", href: "/dashboard/incomplete-orders", icon: Clock, roles: ["OWNER", "ADMIN", "OPS", "STAFF"] },
    { label: "Live Inbox", href: "/dashboard/inbox", icon: MessageSquare, roles: ["OWNER", "ADMIN", "OPS", "STAFF"] },
    { label: "Product Manager", href: "/dashboard/products", icon: PackageCheck, roles: ["OWNER", "ADMIN", "OPS", "STAFF"] },
    { label: "Coupons & Offers", href: "/dashboard/coupons", icon: Tag, roles: ["OWNER", "ADMIN", "OPS", "STAFF"] },
    { label: "Catalog & Stock", href: "/dashboard/inventory", icon: Boxes, roles: ["OWNER", "ADMIN", "OPS", "STAFF"] },
    { label: "Couriers & Labels", href: "/dashboard/couriers", icon: Truck, roles: ["OWNER", "ADMIN", "OPS"] },
    { label: "MFS Payments", href: "/dashboard/mfs", icon: CreditCard, roles: ["OWNER", "ADMIN", "OPS"] },
    { label: "Due Manager", href: "/dashboard/due", icon: Wallet, roles: ["OWNER", "ADMIN", "OPS", "STAFF"] },
    { label: "Reviews & Ratings", href: "/dashboard/reviews", icon: Star, roles: ["OWNER", "ADMIN", "OPS", "STAFF"] },
    { label: "Analytics & Audit", href: "/dashboard/analytics", icon: BarChart3, roles: ["OWNER", "ADMIN"] },
    { label: "Settings > Channels", href: "/dashboard/settings", icon: Settings, roles: ["OWNER", "ADMIN"] },
    { label: "Store Customizer", href: "/dashboard/store-customizer", icon: Sparkles, roles: ["OWNER", "ADMIN", "OPS", "STAFF"] },
  ];

  const userRole = user?.role || "STAFF";
  const navItems = allNavItems.filter((item) => item.roles.includes(userRole));
  const tenantIdentifier = (user?.tenantId || (user as any)?.TenantId || "default") as string;
  const storeName = user?.tenantName || (user as any)?.TenantName || "Elegant Ingenue";

  return (
    <div className="flex h-screen bg-[#0b1120] text-slate-100 overflow-hidden font-sans">
      {/* Sleek Minimalist Sidebar (Titanium Charcoal Finish) */}
      <aside className="w-64 bg-[#080d1a] text-white flex flex-col shrink-0 no-print border-r border-slate-800 shadow-xl">
        {/* Brand Header */}
        <div className="p-5 border-b border-slate-800/80 flex items-center gap-3">
          <img
            src="/elegant-ingenue-logo.jpg"
            alt="Elegant Ingenue"
            className="h-10 w-10 rounded-full object-cover border-2 border-amber-400/40 shadow-md shrink-0"
          />
          <div className="truncate">
            <div className="font-bold text-sm tracking-tight text-white truncate font-serif">{storeName}</div>
            <div className="text-[10px] text-amber-400/90 font-medium tracking-wider flex items-center gap-1.5 mt-0.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <span>Luxury Jewellery Ops</span>
            </div>
          </div>
        </div>

        {/* Navigation Links with Soft Pill States */}
        <nav className="p-3.5 space-y-1.5 flex-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                style={isActive ? { background: colorScheme.gradient } : {}}
                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all ${isActive
                  ? "text-white shadow-md shadow-orange-950/30 font-bold"
                  : "text-slate-400 hover:text-slate-100 hover:bg-slate-800/60"
                  }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? "text-white" : "text-slate-400"}`} />
                <span>{t(item.label)}</span>
              </Link>
            );
          })}
        </nav>

        {/* User Card Drawer */}
        <div className="p-4 border-t border-slate-800 bg-[#050811]/90">
          <div className="flex items-center justify-between mb-2.5">
            <div className="truncate mr-2">
              <div className="text-xs font-bold text-slate-200 truncate">{user?.fullName || "Operations Admin"}</div>
              <div className="text-[10px] text-slate-400 truncate">{user?.email || "admin@demofashion.com"}</div>
            </div>
            <span
              className="px-2 py-0.5 text-[10px] font-extrabold uppercase rounded-full text-white shrink-0 shadow-sm"
              style={{ background: colorScheme.gradient }}
            >
              {userRole}
            </span>
          </div>
          <button
            onClick={() => logout()}
            className="w-full py-1.5 px-3 bg-slate-800/80 hover:bg-rose-950/60 hover:text-rose-300 text-slate-300 text-xs font-semibold rounded-lg flex items-center justify-center gap-2 transition"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{t("Sign Out")}</span>
          </button>
        </div>
      </aside>

      {/* Main Content Viewport */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top Header matching reference pill bar */}
        <header className="h-16 bg-[#0f172a] border-b border-slate-800/90 px-6 flex items-center justify-between no-print shrink-0 shadow-sm z-10 transition-colors">
          {/* Search Pill Input */}
          <div className="flex items-center gap-3 flex-1 max-w-md">
            <form onSubmit={handleSearchSubmit} className="relative w-full">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-2.5 pointer-events-none" />
              <input
                type="search"
                placeholder={t("Search orders by Order #, phone or name... (Enter)")}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-2 text-xs bg-[#1e293b] hover:bg-slate-800 border border-slate-700/70 rounded-full focus:outline-none focus:ring-2 transition text-slate-100 placeholder-slate-400 font-medium"
                style={{ "--tw-ring-color": colorScheme.ring } as React.CSSProperties}
              />
            </form>
          </div>

          {/* Action Header Elements */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Live Auto-Polling Clock Badge */}
            <div className="hidden lg:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#1e293b] text-emerald-400 border border-slate-700/80 text-[11px] font-semibold">
              <Clock className="w-3.5 h-3.5 text-emerald-400 animate-pulse" />
              <span>{t("Auto-polling")} (30s){lastSyncTime ? ` • ${lastSyncTime}` : ""}</span>
            </div>

            {/* Tenant Context Badge */}
            <div
              className="hidden xl:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#1e293b] text-slate-300 text-[11px] font-mono border border-slate-700/80"
              title={`Tenant Context UUID: ${tenantIdentifier}`}
            >
              <Shield className="w-3 h-3" style={{ color: colorScheme.primary }} />
              <span>{t("Tenant")}: {tenantIdentifier.slice(0, 8)}...</span>
            </div>

            {/* View Customer Storefront Pill */}
            <Link
              href="/"
              target="_blank"
              className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#1e293b] hover:bg-slate-700 text-slate-200 text-xs font-bold border border-slate-700/80 transition"
              title="কাস্টমার স্টোরফ্রন্ট দেখুন (Elegant Ingenue Layout)"
            >
              <Store className="w-3.5 h-3.5" style={{ color: colorScheme.primary }} />
              <span>{language === "bn" ? "স্টোরফ্রন্ট" : "Live Store"}</span>
            </Link>

            {/* Color Swatch Picker */}
            <ColorSwitcherPill />

            {/* Language Switcher Button (BN / EN) */}
            <button
              type="button"
              onClick={toggleLanguage}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#1e293b] hover:bg-slate-700 text-slate-200 text-xs font-bold border border-slate-700/80 transition"
              title={language === "en" ? "বাংলা ভাষায় পরিবর্তন করুন" : "Switch to English"}
            >
              <Globe className="w-3.5 h-3.5" style={{ color: colorScheme.primary }} />
              <span>{language === "en" ? "English" : "বাংলা"}</span>
              <span className="text-[10px] text-slate-400 font-normal">
                ({language === "en" ? "বাং" : "EN"})
              </span>
            </button>

            {/* Theme Toggle Button (Light / Dark) */}
            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 rounded-full bg-[#1e293b] hover:bg-slate-700 text-amber-400 border border-slate-700/80 transition"
              title={theme === "dark" ? t("Light Mode") : t("Dark Mode")}
              aria-label="Toggle theme"
            >
              {theme === "dark" ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-slate-400" />
              )}
            </button>

            {/* Notification Bell — real pending orders + unmatched MFS */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setBellOpen((v) => !v)}
                aria-label="Notifications"
                className="relative p-2 rounded-full bg-[#1e293b] hover:bg-slate-700 text-slate-300 transition"
              >
                <Bell className="w-4 h-4" />
                {notificationCount > 0 && (
                  <span className="absolute -top-1 -right-1 h-4 min-w-[1rem] px-1 rounded-full bg-orange-500 text-white text-[9px] font-bold flex items-center justify-center ring-2 ring-[#0f172a]">
                    {notificationCount}
                  </span>
                )}
              </button>
              {bellOpen && (
                <div className="absolute right-0 top-11 w-80 max-h-96 overflow-y-auto bg-[#1e293b] rounded-2xl border border-slate-700 shadow-2xl z-50">
                  <div className="p-3 border-b border-slate-700 flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-100">{t("Ops Notifications")}</span>
                    <button onClick={() => setBellOpen(false)} className="text-[10px] font-bold text-slate-400 hover:text-slate-200">
                      {t("Close")}
                    </button>
                  </div>
                  {notificationItems.length === 0 ? (
                    <div className="p-4 text-center text-[11px] text-slate-400">{t("All clear — no pending orders or unmatched MFS receipts.")}</div>
                  ) : (
                    <ul className="divide-y divide-slate-700">
                      {notificationItems.map((n) => (
                        <li key={n.id}>
                          <Link
                            href={n.href}
                            onClick={() => setBellOpen(false)}
                            className="block px-3 py-2.5 hover:bg-slate-800/80 transition"
                          >
                            <div className="text-[11px] font-bold text-slate-200">{n.label}</div>
                            <div className="text-[10px] text-slate-400 mt-0.5">{n.detail}</div>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            {/* Primary Action Button (iPhone 17 Pro Orange Accent) */}
            <Link
              href="/dashboard/couriers"
              className="px-4 py-2 text-white rounded-full text-xs font-bold shadow-md flex items-center gap-1.5 transition transform active:scale-95"
              style={{ background: colorScheme.gradient }}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t("Dispatch Orders")}</span>
            </Link>
          </div>
        </header>

        {/* View Body (Titanium Dark Slate #0b1120) */}
        <main className="flex-1 overflow-y-auto p-4 md:p-6 bg-[#0b1120] pb-20 md:pb-6"><RoleGuard>{children}</RoleGuard></main>
      </div>

      {/* Tier 3 Mobile Floating Bottom Pill Navigation Bar (Reference Artwork Smartphone View) */}
      <nav className="md:hidden fixed bottom-4 left-4 right-4 z-40 bg-[#080d1a]/95 backdrop-blur-md rounded-full shadow-2xl border border-slate-800 p-2 flex items-center justify-around text-white no-print">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              style={isActive ? { background: colorScheme.gradient } : {}}
              className={`p-2 rounded-full transition flex flex-col items-center gap-0.5 ${isActive ? "text-white shadow-lg" : "text-slate-400 hover:text-white"
                }`}
              title={t(item.label)}
            >
              <Icon className="w-4 h-4" />
              <span className="text-[9px] font-semibold">{t(item.label).split(" ")[0]}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
