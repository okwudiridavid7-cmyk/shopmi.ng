"use client";

import type { ReactNode } from "react";
import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { SiteHeader, MobileMarketplaceSearch } from "./site-header";
import { PlatformFooter } from "./footers";
import { FaviconSync } from "@/components/favicon-sync";
import { SiteTicker } from "@/components/site-ticker";
import { ChatWidgets } from "@/components/chat-widgets";
import { usePlatformBranding } from "@/hooks/use-branding";
import { isUnderPath } from "@/lib/utils";

function dashboardMode(pathname: string): "buyer" | "seller" | "admin" | null {
  if (pathname === "/notifications") return "buyer";
  if (isUnderPath(pathname, "/seller")) return "seller";
  if (isUnderPath(pathname, "/buyer")) return "buyer";
  if (isUnderPath(pathname, "/admin")) return "admin";
  return null;
}

const AUTH_PREFIXES = [
  "/login",
  "/signup",
  "/forgot-password",
  "/reset-password",
  "/verify-email",
  "/invite",
];

/** Marketplace / auth / dashboard shell - never used for shop storefronts. */
const WARM_ROUTES = [
  "/explore",
  "/login",
  "/signup",
  "/onboarding",
  "/pricing",
  "/buyers",
  "/sellers",
  "/contact",
];

export function PlatformShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    const idle = window.requestIdleCallback
      ? window.requestIdleCallback
      : (cb: () => void) => window.setTimeout(cb, 200);
    const id = idle(() => {
      for (const href of WARM_ROUTES) {
        if (href !== pathname) router.prefetch(href);
      }
    });
    return () => {
      if (typeof window.cancelIdleCallback === "function") {
        window.cancelIdleCallback(id as number);
      } else {
        window.clearTimeout(id as number);
      }
    };
  }, [pathname, router]);
  // Private design previews render without the marketplace chrome.
  if (pathname === "/preview/homepage") return <>{children}</>;
  const mode = dashboardMode(pathname);
  const isDashboard = mode != null;
  const isAuth = AUTH_PREFIXES.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`)
  );
  const isExplore = pathname === "/explore";
  const isHome = pathname === "/";
  const isMarketing =
    isHome ||
    pathname === "/buyers" ||
    pathname === "/sellers" ||
    pathname === "/contact" ||
    pathname === "/privacy" ||
    pathname === "/terms" ||
    pathname === "/faq" ||
    pathname === "/support" ||
    pathname === "/cookies" ||
    pathname === "/pricing";
  const branding = usePlatformBranding().data;
  const ticker = branding?.ticker;

  if (isAuth) {
    return (
      <div data-shell="auth" className="min-h-dvh h-dvh overflow-y-auto">
        <FaviconSync />
        {children}
      </div>
    );
  }

  return (
    <div
      data-shell={mode ?? "platform"}
      className={
        isDashboard
          ? "flex h-dvh flex-col overflow-hidden"
          : "flex min-h-screen flex-col"
      }
    >
      <FaviconSync />
      {ticker?.enabled && ticker.text && !isDashboard && (
        <SiteTicker
          text={ticker.text}
          speed={ticker.speed}
          backgroundColor={ticker.backgroundColor}
          textColor={ticker.textColor}
          storageKey="platform-ticker"
        />
      )}
      {!isDashboard && <SiteHeader />}
      {isExplore && <MobileMarketplaceSearch />}
      {isDashboard ? (
        <div className="min-h-0 flex-1 overflow-hidden">{children}</div>
      ) : isMarketing || isExplore ? (
        <main className="w-full min-w-0 flex-1 motion-safe:animate-page-enter">
          {children}
        </main>
      ) : (
        <main className="mx-auto w-full min-w-0 flex-1 max-w-6xl px-token-6 py-token-8 motion-safe:animate-page-enter">
          {children}
        </main>
      )}
      {!isDashboard && <PlatformFooter />}
      <ChatWidgets
        whatsappUrl={branding?.whatsappUrl}
        chatEmbed={branding?.chatEmbed}
      />
    </div>
  );
}
