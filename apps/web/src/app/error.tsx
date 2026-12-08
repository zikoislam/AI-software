"use client";

import React, { useEffect } from "react";
import Link from "next/link";

export default function ErrorPage({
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
    <div className="min-h-screen flex flex-col items-center justify-center p-4 text-center bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100">
      <h2 className="text-xl font-bold">Something went wrong!</h2>
      <p className="text-xs text-slate-500 mt-1">
        {error?.message || "An unexpected error occurred while rendering the page."}
      </p>
      <div className="mt-4 flex items-center gap-2">
        <button
          onClick={() => reset()}
          className="px-4 py-2 bg-orange-600 text-white rounded-xl text-xs font-bold"
        >
          Try again
        </button>
        <Link
          href="/"
          className="px-4 py-2 bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-bold"
        >
          Go to Home
        </Link>
      </div>
    </div>
  );
}
