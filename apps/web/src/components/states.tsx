"use client";

import React from "react";
import { Loader2, AlertCircle, Inbox } from "lucide-react";

export function LoadingState({ label = "Loading..." }: { label?: string }) {
  return (
    <div className="py-12 text-center text-slate-400">
      <Loader2 className="w-6 h-6 animate-spin text-blue-600 mx-auto mb-2" />
      <span className="text-xs">{label}</span>
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message?: string; onRetry?: () => void }) {
  return (
    <div className="py-12 text-center">
      <AlertCircle className="w-7 h-7 text-rose-500 mx-auto mb-2" />
      <p className="text-xs font-semibold text-rose-700">{message || "Something went wrong while loading data."}</p>
      {onRetry && (
        <button
          onClick={onRetry}
          className="mt-3 px-3.5 py-1.5 text-xs font-bold rounded-full border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 transition"
        >
          Retry
        </button>
      )}
    </div>
  );
}

export function EmptyState({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="py-12 text-center text-slate-400">
      <Inbox className="w-7 h-7 text-slate-300 mx-auto mb-2" />
      <p className="text-xs font-semibold text-slate-600">{title}</p>
      {subtitle && <p className="text-[11px] text-slate-400 mt-1">{subtitle}</p>}
    </div>
  );
}
