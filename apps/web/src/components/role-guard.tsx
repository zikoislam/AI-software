"use client";

import React, { useEffect } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { canAccessPath } from "@/lib/rbac";

/**
 * Client-side route guard for dashboard pages.
 * Renders children only if the current role is permitted for the current path.
 * Real authorization remains server-side (RBAC middleware on every API route).
 */
export function RoleGuard({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  const allowed = !!user && canAccessPath(user.role, pathname);

  useEffect(() => {
    if (!isLoading && user && !allowed) {
      router.replace("/dashboard");
    }
  }, [isLoading, user, allowed, router]);

  if (isLoading || !user) return null;
  if (!allowed) {
    return (
      <div className="flex h-[60vh] items-center justify-center text-center">
        <div>
          <p className="text-sm font-bold text-slate-800">Access restricted</p>
          <p className="text-xs text-slate-500 mt-1">
            Your role ({user.role}) does not have permission for this page.
          </p>
        </div>
      </div>
    );
  }
  return <>{children}</>;
}
