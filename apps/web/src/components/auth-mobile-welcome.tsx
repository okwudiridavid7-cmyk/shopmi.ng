"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BrandMark } from "@/components/brand-mark";
import { cn } from "@/lib/utils";

const SLIDE_MS = 5200;

const SLIDES = [
  {
    title: "Shop local brands across Nigeria",
    src: "https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=1200&h=1600&q=70",
    alt: "Shopper browsing clothes in a store",
  },
  {
    title: "Open your shop and start selling",
    src: "https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?auto=format&fit=crop&w=1200&h=1600&q=70",
    alt: "Seller taking a payment on a phone",
  },
  {
    title: "One cart. Pay once. Track every order.",
    src: "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=1200&h=1600&q=70",
    alt: "Person using a phone",
  },
] as const;

export function AuthMobileWelcome({
  onLogin,
  getStartedHref,
  onGetStarted,
}: {
  onLogin: () => void;
  getStartedHref: string;
  /** Stay on this page instead of following getStartedHref. */
  onGetStarted?: () => void;
}) {
  const [index, setIndex] = useState(0);
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => setReduceMotion(media.matches);
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, []);

  useEffect(() => {
    if (reduceMotion) return;
    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % SLIDES.length);
    }, SLIDE_MS);
    return () => window.clearInterval(timer);
  }, [reduceMotion]);

  useEffect(() => {
    for (const slide of SLIDES) {
      const img = new Image();
      img.src = slide.src;
    }
  }, []);

  return (
    <section className="relative flex min-h-dvh flex-col overflow-hidden bg-black text-white lg:hidden">
      {SLIDES.map((slide, i) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={slide.src}
          src={slide.src}
          alt={i === index ? slide.alt : ""}
          className={cn(
            "absolute inset-0 h-full w-full object-cover object-[center_22%] transition-opacity duration-700",
            i === index ? "opacity-100" : "opacity-0"
          )}
        />
      ))}
      <div className="absolute inset-0 bg-gradient-to-b from-black/80 via-black/20 to-black/70" />

      <div className="relative z-10 flex min-h-dvh flex-col px-5 pb-8 pt-5">
        <div className="flex items-center gap-4">
          <div className="flex min-w-0 flex-1 gap-1.5" aria-hidden>
            {SLIDES.map((slide, i) => (
              <span key={slide.title} className="h-1 flex-1 overflow-hidden rounded-full bg-white/30">
                <span
                  key={i === index ? `${index}-on` : `${i}-off`}
                  className={cn(
                    "block h-full rounded-full bg-white",
                    i < index && "w-full",
                    i > index && "w-0",
                    i === index &&
                      (reduceMotion
                        ? "w-full"
                        : "w-full origin-left animate-auth-welcome-bar")
                  )}
                  style={
                    i === index && !reduceMotion
                      ? { animationDuration: `${SLIDE_MS}ms` }
                      : undefined
                  }
                />
              </span>
            ))}
          </div>
          <BrandMark href="/" inverted className="shrink-0 [&_img]:h-8" />
        </div>

        <h1 className="mt-10 max-w-[12ch] text-balance font-display text-[2.15rem] font-bold leading-[1.05] tracking-tight">
          {SLIDES[index]!.title}
        </h1>

        <div className="mt-auto space-y-3">
          {onGetStarted ? (
            <button
              type="button"
              onClick={onGetStarted}
              className="flex h-12 w-full items-center justify-center rounded-xl bg-accent-strong text-base font-semibold text-white transition hover:brightness-95"
            >
              Get started
            </button>
          ) : (
            <Link
              href={getStartedHref}
              className="flex h-12 w-full items-center justify-center rounded-xl bg-accent-strong text-base font-semibold text-white transition hover:brightness-95"
            >
              Get started
            </Link>
          )}
          <button
            type="button"
            onClick={onLogin}
            className="flex h-12 w-full items-center justify-center rounded-xl bg-white text-base font-semibold text-neutral-950 transition hover:bg-white/90"
          >
            Log in
          </button>
          <p className="flex justify-center pt-1">
            <span className="rounded-full bg-black/55 px-4 py-2 text-sm font-medium text-white">
              English
            </span>
          </p>
        </div>
      </div>
    </section>
  );
}
