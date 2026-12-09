"use client";

import * as React from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { createPortal } from "react-dom";
import { ArrowRight, X } from "lucide-react";

export type TourPlacement = "top" | "bottom" | "left" | "right" | "auto" | "center";

export type TourStep = {
  target?: string;
  title: string;
  content: React.ReactNode;
  placement?: TourPlacement;
  padding?: number;
};

export type TourProps = {
  steps: TourStep[];
  open: boolean;
  onOpenChange?: (open: boolean) => void;
  index?: number;
  onIndexChange?: (index: number) => void;
  onFinish?: () => void;
  onSkip?: () => void;
  showProgress?: boolean;
  clickToNext?: boolean;
  dark?: boolean;
  className?: string;
};

type Rect = { top: number; left: number; width: number; height: number };

const SPRING = { type: "spring" as const, stiffness: 320, damping: 32, mass: 0.7 };

export function Tour({
  steps,
  open,
  onOpenChange,
  index: controlledIndex,
  onIndexChange,
  onFinish,
  onSkip,
  showProgress = true,
  clickToNext = false,
  dark,
  className,
}: TourProps) {
  const reduce = useReducedMotion();
  const [mounted, setMounted] = React.useState(false);
  const [indexState, setIndexState] = React.useState(0);
  const index = controlledIndex ?? indexState;
  const setIndex = React.useCallback((nextIndex: number) => {
    onIndexChange?.(nextIndex);
    setIndexState(nextIndex);
  }, [onIndexChange]);

  const rootRef = React.useRef<HTMLDivElement>(null);
  const cardRef = React.useRef<HTMLDivElement>(null);
  const [rect, setRect] = React.useState<Rect | null>(null);
  const [cardSize, setCardSize] = React.useState({ w: 320, h: 168 });
  const [viewport, setViewport] = React.useState({ w: 1024, h: 768 });

  React.useEffect(() => setMounted(true), []);

  const step = steps[index];
  const count = steps.length;
  const isFirst = index === 0;
  const isLast = index === count - 1;
  const padding = step?.padding ?? 8;

  const finish = React.useCallback(() => {
    onFinish?.();
    onOpenChange?.(false);
    setIndexState(0);
  }, [onFinish, onOpenChange]);

  const skip = React.useCallback(() => {
    onSkip?.();
    onOpenChange?.(false);
    setIndexState(0);
  }, [onSkip, onOpenChange]);

  const next = React.useCallback(() => {
    if (isLast) finish();
    else setIndex(index + 1);
  }, [finish, index, isLast, setIndex]);

  const back = React.useCallback(() => {
    if (!isFirst) setIndex(index - 1);
  }, [index, isFirst, setIndex]);

  React.useEffect(() => {
    if (!open) return;
    const measure = () => {
      setViewport({ w: window.innerWidth, h: window.innerHeight });
      if (!step?.target) {
        setRect(null);
        return;
      }
      const target = document.querySelector(step.target);
      if (!(target instanceof HTMLElement)) {
        setRect(null);
        return;
      }
      const bounds = target.getBoundingClientRect();
      setRect({ top: bounds.top, left: bounds.left, width: bounds.width, height: bounds.height });
    };

    const target = step?.target ? document.querySelector(step.target) : null;
    target?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center", inline: "center" });
    measure();
    const settle = window.setTimeout(measure, reduce ? 0 : 320);
    window.addEventListener("scroll", measure, true);
    window.addEventListener("resize", measure);
    return () => {
      window.clearTimeout(settle);
      window.removeEventListener("scroll", measure, true);
      window.removeEventListener("resize", measure);
    };
  }, [index, open, reduce, step]);

  React.useLayoutEffect(() => {
    if (!cardRef.current) return;
    const bounds = cardRef.current.getBoundingClientRect();
    setCardSize({ w: bounds.width, h: bounds.height });
  }, [index, open, rect]);

  React.useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        skip();
      } else if (event.key === "ArrowRight" || event.key === "Enter") {
        event.preventDefault();
        next();
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        back();
      } else if (event.key === "Tab") {
        const focusables = cardRef.current?.querySelectorAll<HTMLElement>(
          "button, [href], input, [tabindex]:not([tabindex='-1'])",
        );
        if (!focusables?.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [back, next, open, skip]);

  React.useEffect(() => {
    if (!open) return;
    const timeout = window.setTimeout(() => {
      cardRef.current?.querySelector<HTMLElement>("[data-tour-primary]")?.focus();
    }, 40);
    return () => window.clearTimeout(timeout);
  }, [index, open]);

  if (!mounted || !open || !step) return null;

  const isDark = dark ?? !!rootRef.current?.closest(".dark");
  const gap = 14;
  let placement: TourPlacement = step.placement ?? "auto";
  if (!rect) placement = "center";
  if (placement === "auto" && rect) {
    if (rect.top + rect.height + gap + cardSize.h < viewport.h) placement = "bottom";
    else if (rect.top - gap - cardSize.h > 0) placement = "top";
    else if (rect.left + rect.width + gap + cardSize.w < viewport.w) placement = "right";
    else placement = "left";
  }

  let left = viewport.w / 2 - cardSize.w / 2;
  let top = viewport.h / 2 - cardSize.h / 2;
  if (rect) {
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    if (placement === "bottom") {
      left = centerX - cardSize.w / 2;
      top = rect.top + rect.height + gap + padding;
    } else if (placement === "top") {
      left = centerX - cardSize.w / 2;
      top = rect.top - gap - padding - cardSize.h;
    } else if (placement === "right") {
      left = rect.left + rect.width + gap + padding;
      top = centerY - cardSize.h / 2;
    } else if (placement === "left") {
      left = rect.left - gap - padding - cardSize.w;
      top = centerY - cardSize.h / 2;
    }
  }
  left = Math.max(12, Math.min(left, viewport.w - 12 - cardSize.w));
  top = Math.max(12, Math.min(top, viewport.h - 12 - cardSize.h));

  const spotlight = rect
    ? { top: rect.top - padding, left: rect.left - padding, width: rect.width + padding * 2, height: rect.height + padding * 2 }
    : null;
  const overlay = isDark ? "rgba(4, 4, 6, 0.68)" : "rgba(17, 17, 20, 0.52)";

  return createPortal(
    <div ref={rootRef} className={`${isDark ? "dark" : ""} ${className ?? ""}`}>
      <AnimatePresence>
        <motion.div
          key="product-tour-layer"
          className="fixed inset-0 z-[100]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduce ? 0 : 0.2 }}
          role="dialog"
          aria-modal="true"
          aria-label={step.title}
        >
          <div className="absolute inset-0" onClick={() => clickToNext && next()} />
          {spotlight ? (
            <motion.div
              className="pointer-events-none absolute rounded-xl"
              initial={false}
              animate={{ top: spotlight.top, left: spotlight.left, width: spotlight.width, height: spotlight.height }}
              transition={reduce ? { duration: 0 } : SPRING}
              style={{
                boxShadow: `0 0 0 9999px ${overlay}`,
                outline: isDark ? "1px solid rgba(255,255,255,0.18)" : "1px solid rgba(255,255,255,0.9)",
                outlineOffset: 2,
              }}
            />
          ) : (
            <motion.div className="pointer-events-none absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ background: overlay }} />
          )}

          <motion.div
            ref={cardRef}
            className="absolute w-[340px] max-w-[calc(100vw-24px)] rounded-2xl border border-border bg-card p-5 text-foreground shadow-2xl shadow-black/25"
            initial={reduce ? false : { opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1, left, top }}
            transition={reduce ? { duration: 0 } : SPRING}
            style={{ left, top }}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <h3 className="text-sm font-semibold leading-snug">{step.title}</h3>
              <button
                type="button"
                onClick={skip}
                aria-label="Close tour"
                className="-mr-1 -mt-1 rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-2 text-[13px] leading-relaxed text-muted-foreground">{step.content}</div>

            <div className="mt-5 flex items-center justify-between gap-3">
              {showProgress ? (
                <div className="flex items-center gap-1.5" aria-label={`Step ${index + 1} of ${count}`}>
                  {steps.map((_, stepIndex) => (
                    <span key={stepIndex} className={`h-1.5 rounded-full transition-all ${stepIndex === index ? "w-4 bg-accent" : "w-1.5 bg-border"}`} />
                  ))}
                </div>
              ) : <span className="text-xs tabular-nums text-muted-foreground">{index + 1} / {count}</span>}

              <div className="flex items-center gap-1.5">
                {!isFirst && (
                  <button type="button" onClick={back} className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">
                    Back
                  </button>
                )}
                <button
                  type="button"
                  data-tour-primary
                  onClick={next}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-accent-strong px-3 py-1.5 text-xs font-semibold text-accent-foreground transition hover:brightness-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                >
                  {isLast ? "Done" : "Next"}
                  {!isLast && <ArrowRight className="h-3.5 w-3.5" />}
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      </AnimatePresence>
    </div>,
    document.body,
  );
}

export function useTour(storageKey?: string) {
  const [open, setOpen] = React.useState(false);
  const [index, setIndex] = React.useState(0);

  const seen = React.useCallback(() => {
    if (!storageKey) return false;
    try {
      return localStorage.getItem(storageKey) === "1";
    } catch {
      return false;
    }
  }, [storageKey]);

  const start = React.useCallback(() => {
    setIndex(0);
    setOpen(true);
  }, []);

  const markSeen = React.useCallback(() => {
    if (!storageKey) return;
    try {
      localStorage.setItem(storageKey, "1");
    } catch {
      // Storage may be unavailable in private browsing; the tour still completes.
    }
  }, [storageKey]);

  return { open, setOpen, index, setIndex, start, seen, markSeen };
}
