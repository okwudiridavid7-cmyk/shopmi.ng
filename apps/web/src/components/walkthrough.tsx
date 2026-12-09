"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import { Tour, type TourStep } from "@/components/ui/product-tour";

const GENERIC_STORAGE_KEY = "vendors-walkthrough-done";
const PENDING_KEY = "vendors-walkthrough-pending";
const REPLAY_EVENT = "vendors:replay-dashboard-tour";

const STEPS: TourStep[] = [
  {
    target: '[data-tour="nav-marketplace"]',
    title: "Browse the marketplace",
    content: "Filter products by category, brand, price, and location.",
  },
  {
    target: '[data-tour="nav-sell"]',
    title: "Open a shop",
    content: "Set up your account, shop, and first product in a few steps.",
  },
  {
    target: '[data-tour="nav-buyer"]',
    title: "Track orders",
    content: "Your buyer dashboard holds order history, invoices, and favorites.",
  },
];

const BUYER_STEPS: TourStep[] = [
  {
    target: '[data-tour="buyer-nav"]',
    title: "Your buyer workspace",
    content: "Open your orders, saved favorites, and account details from the sidebar.",
    placement: "right",
  },
  {
    target: '[data-tour="buyer-overview"]',
    title: "Keep track of your purchases",
    content: "Your dashboard brings spending, order updates, and recent activity together.",
    placement: "top",
  },
  {
    target: '[data-tour="marketplace-link"]',
    title: "Back to the marketplace",
    content: "Browse shops and discover products whenever you’re ready.",
    placement: "bottom",
  },
];

const SELLER_STEPS: TourStep[] = [
  {
    target: '[data-tour="seller-nav"]',
    title: "Your seller workspace",
    content: "Manage products, orders, your storefront, and business settings from the sidebar.",
    placement: "right",
  },
  {
    target: '[data-tour="seller-overview"]',
    title: "Your shop at a glance",
    content: "See today’s sales, orders, live products, and plan status here.",
    placement: "bottom",
  },
  {
    target: '[data-tour="seller-setup"]',
    title: "Get your shop ready",
    content: "Complete your shop details, business information, branding, and first product here. You can return to unfinished steps anytime.",
    placement: "bottom",
  },
  {
    target: '[data-tour="marketplace-link"]',
    title: "Visit the marketplace",
    content: "See your storefront in the same place your customers shop.",
    placement: "bottom",
  },
];

function dashboardMode(pathname: string): "buyer" | "seller" | null {
  if (pathname.startsWith("/seller")) return "seller";
  if (pathname.startsWith("/buyer")) return "buyer";
  return null;
}

function readStorage(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function readPendingStorage(): string | null {
  try {
    return sessionStorage.getItem(PENDING_KEY);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // The tour remains available when browser storage is disabled.
  }
}

export function Walkthrough() {
  const pathname = usePathname();
  const mode = dashboardMode(pathname);
  const [step, setStep] = useState(0);
  const [active, setActive] = useState(false);
  const [mobile, setMobile] = useState(false);
  const steps = useMemo(() => {
    const dashboardSteps = mode === "seller" ? SELLER_STEPS : mode === "buyer" ? BUYER_STEPS : null;
    if (!dashboardSteps) return STEPS;
    if (!mobile) return dashboardSteps;
    return dashboardSteps.map((tourStep, index) => index === 0
      ? { ...tourStep, target: '[data-tour="dashboard-menu"]', placement: "bottom" as const }
      : tourStep);
  }, [mode, mobile]);
  const storageKey = mode ? `vendors-${mode}-walkthrough-done` : GENERIC_STORAGE_KEY;

  useEffect(() => {
    const updateViewport = () => setMobile(window.innerWidth < 1024);
    updateViewport();
    window.addEventListener("resize", updateViewport);
    return () => window.removeEventListener("resize", updateViewport);
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const fromCongrats = params.get("walkthrough") === "1";
    if (readStorage(storageKey) && params.get("replay") !== "1") return;
    if (!readPendingStorage() && !fromCongrats) return;
    if (fromCongrats) {
      try {
        sessionStorage.setItem(PENDING_KEY, "1");
      } catch {
        // The query parameter still starts this walkthrough when storage is disabled.
      }
    }
    setStep(0);
    setActive(true);
  }, [pathname, storageKey]);

  useEffect(() => {
    if (!mode) return;
    const onReplay = (event: Event) => {
      const detail = (event as CustomEvent<{ mode?: string }>).detail;
      if (detail?.mode !== mode) return;
      setStep(0);
      setActive(true);
    };
    window.addEventListener(REPLAY_EVENT, onReplay);
    return () => window.removeEventListener(REPLAY_EVENT, onReplay);
  }, [mode]);

  const finish = useCallback(() => {
    writeStorage(storageKey, "1");
    try {
      sessionStorage.removeItem(PENDING_KEY);
    } catch {
      // The local completion flag still records the finished walkthrough.
    }
    setActive(false);
  }, [storageKey]);

  return (
    <Tour
      steps={steps}
      open={active}
      onOpenChange={setActive}
      index={step}
      onIndexChange={setStep}
      onFinish={finish}
      onSkip={finish}
    />
  );
}

/** Call after signup/onboarding success to show the right dashboard tour once. */
export function markWalkthroughPending() {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(PENDING_KEY, "1");
  } catch {
    // The dashboard navbar replay control remains available without storage.
  }
}

export function replayDashboardTour(mode: "buyer" | "seller") {
  if (typeof window === "undefined") return;
  const dashboardPath = `/${mode}`;
  const currentPath = window.location.pathname.replace(/\/+$/, "") || "/";
  if (currentPath !== dashboardPath) {
    window.location.assign(`${dashboardPath}?walkthrough=1&replay=1`);
    return;
  }
  window.dispatchEvent(new CustomEvent(REPLAY_EVENT, { detail: { mode } }));
}
