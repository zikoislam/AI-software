"use client";

import React, { useEffect } from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col items-center justify-center p-4 text-center bg-slate-50 font-sans">
        <h2 className="text-xl font-bold text-slate-900">Application Error</h2>
        <p className="text-xs text-slate-500 mt-1">
          {error?.message || "An unexpected critical error occurred."}
        </p>
        <button
          onClick={() => reset()}
          className="mt-4 px-4 py-2 bg-orange-600 text-white rounded-xl text-xs font-bold shadow-md"
        >
          Reload
        </button>
      </body>
    </html>
  );
}
