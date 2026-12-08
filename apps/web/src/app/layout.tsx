import "./globals.css";
import React from "react";
import { QueryProvider } from "@/lib/query-provider";
import { AuthProvider } from "@/lib/auth-context";
import { ThemeProvider } from "@/lib/theme-context";
import { LanguageProvider } from "@/lib/language-context";
import { BrandColorProvider } from "@/lib/brand-color-context";
import { DynamicStoreProvider } from "@/lib/dynamic-store-context";

export const metadata = {
  title: "Elegant Ingenue — Luxury Jewellery & Adornments",
  description: "Handcrafted Luxury Jewellery, 18K Gold Plated Chokers, Bridal Sets, Bangles & Rings in Bangladesh. Cash on Delivery Nationwide.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <QueryProvider>
          <AuthProvider>
            <ThemeProvider>
              <LanguageProvider>
                <BrandColorProvider>
                  <DynamicStoreProvider>{children}</DynamicStoreProvider>
                </BrandColorProvider>
              </LanguageProvider>
            </ThemeProvider>
          </AuthProvider>
        </QueryProvider>
      </body>
    </html>
  );
}

