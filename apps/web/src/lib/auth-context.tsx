"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import { api, setAccessToken } from "./api";

export interface User {
  userId: string;
  email: string;
  fullName: string;
  role: "OWNER" | "ADMIN" | "OPS" | "STAFF";
  tenantId: string;
  tenantName?: string;
}

const normalizeUser = (u: any): User | null => {
  if (!u) return null;
  return {
    userId: u.userId || u.id || u.Id || "",
    email: u.email || u.Email || "",
    fullName: u.fullName || u.FullName || "",
    role: u.role || u.Role || "STAFF",
    tenantId: u.tenantId || u.TenantId || "",
    tenantName: u.tenantName || u.TenantName || "",
  };
};

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Initialize session on mount via /auth/refresh or /auth/me
  useEffect(() => {
    async function initSession() {
      try {
        const res = await api.post("/auth/refresh");
        const token = res.data?.data?.accessToken;
        if (token) {
          setAccessToken(token);
          const meRes = await api.get("/auth/me");
          setUser(normalizeUser(meRes.data?.data?.user));
        }
      } catch (err) {
        setUser(null);
        setAccessToken(null);
      } finally {
        setIsLoading(false);
      }
    }

    initSession();
  }, []);

  const login = async (email: string, password: string) => {
    const res = await api.post("/auth/login", { email, password });
    const { accessToken, user: loggedInUser } = res.data?.data;
    setAccessToken(accessToken);
    setUser(normalizeUser(loggedInUser));
  };

  const logout = async () => {
    try {
      await api.post("/auth/logout");
    } finally {
      setAccessToken(null);
      setUser(null);
      if (typeof window !== "undefined") {
        window.location.href = "/login";
      }
    }
  };

  return (
    <AuthContext.Provider value={{ user, isLoading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}

