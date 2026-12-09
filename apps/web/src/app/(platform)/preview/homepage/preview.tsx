"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ExternalLink, LoaderCircle } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { loginUrl } from "@/lib/auth-redirect";

const directions = ["Marketplace-first", "Seller-first", "Editorial-marketplace"] as const;
type Direction = (typeof directions)[number];

export default function HomepagePreview() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const preview = useRef<HTMLDivElement>(null);
  const [markup, setMarkup] = useState("");
  const [direction, setDirection] = useState<Direction>(directions[0]);

  useEffect(() => {
    if (!loading && !user) router.replace(loginUrl("/preview/homepage"));
  }, [loading, user, router]);

  useEffect(() => {
    let cancelled = false;
    fetch("/homepage-directions.html")
      .then((response) => {
        if (!response.ok) throw new Error("Could not load the homepage preview");
        return response.text();
      })
      .then((html) => { if (!cancelled) setMarkup(html); })
      .catch(() => { if (!cancelled) setMarkup("<p style='padding:24px'>The preview could not be loaded. Refresh the page to try again.</p>"); });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    const root = preview.current?.querySelector<HTMLElement>(".viz-carousel");
    if (!root) return;
    for (const section of root.querySelectorAll<HTMLElement>("[data-variant]")) {
      section.style.display = section.dataset.variant === direction ? "block" : "none";
    }
    root.style.minHeight = "100vh";
  }, [direction, markup]);

  if (loading || !user) {
    return <div className="flex min-h-dvh items-center justify-center bg-white text-neutral-500"><LoaderCircle className="mr-2 h-4 w-4 animate-spin" />Loading private preview…</div>;
  }

  return (
    <main className="min-h-dvh bg-[#f5f4f2] text-[#24221f]">
      <header className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 border-b border-black/5 bg-white/95 px-4 py-3 backdrop-blur sm:px-6">
        <div className="flex items-center gap-3">
          <button type="button" onClick={() => router.back()} aria-label="Go back" className="rounded-lg border border-black/10 p-2 text-neutral-600 hover:bg-neutral-50"><ArrowLeft className="h-4 w-4" /></button>
          <div><p className="text-sm font-semibold">Homepage directions</p><p className="text-xs text-neutral-500">Private preview · light-only concept</p></div>
        </div>
        <nav aria-label="Homepage concepts" className="flex flex-wrap gap-1 rounded-xl bg-neutral-100 p-1">
          {directions.map((item) => (
            <button key={item} type="button" onClick={() => setDirection(item)} aria-pressed={direction === item} className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${direction === item ? "bg-white text-neutral-900 shadow-sm" : "text-neutral-500 hover:text-neutral-800"}`}>
              {item.replaceAll("-", " ")}
            </button>
          ))}
        </nav>
        <a href="/" className="hidden items-center gap-1.5 text-xs font-semibold text-neutral-600 hover:text-neutral-900 sm:flex">Open live homepage <ExternalLink className="h-3.5 w-3.5" /></a>
      </header>
      <div
        ref={preview}
        aria-label={`${direction.replaceAll("-", " ")} homepage concept`}
        className="min-h-[calc(100dvh-65px)] bg-white"
        dangerouslySetInnerHTML={{ __html: markup }}
      />
    </main>
  );
}
