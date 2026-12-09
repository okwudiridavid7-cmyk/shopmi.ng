"use client";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, BriefcaseBusiness, LoaderCircle, Package, Palette, Store, X } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useSellerBranding, useSellerShop } from "@/hooks/use-seller";
import { CountryStateSelect } from "@/components/country-state-select";
import { LogoBuilder, type LogoBuilderValue } from "@/components/logo-builder";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { useToast } from "@/components/ui/toast";

type SetupTask = { id: "shop" | "business" | "branding" | "product"; title: string; description: string; complete: boolean };
type Answers = { categoryFocus?: string; sellingExperience?: string; fulfillmentMethod?: string; weeklyOrders?: string; currencies?: string[]; staffCount?: string; physicalStores?: string };
type SetupData = { progress: number; tasks: SetupTask[]; answers: Answers };

const CURRENCIES = ["NGN", "USD", "GBP", "KES"];

export function SellerSetupModal({ initialTaskId, onClose }: { initialTaskId: SetupTask["id"]; onClose: () => void }) {
  const qc = useQueryClient();
  const { toast } = useToast();
  const setup = useQuery({ queryKey: ["seller", "setup"], queryFn: () => apiFetch<SetupData>("/api/seller/setup") });
  const shopQ = useSellerShop();
  const brandingQ = useSellerBranding();
  const [activeId, setActiveId] = useState<SetupTask["id"] | null>(initialTaskId);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [shop, setShop] = useState({ name: "", description: "", location: "", countryCode: "", stateCode: "", address: "", email: "", phone: "" });
  const [answers, setAnswers] = useState<Answers>({ currencies: ["NGN"] });
  const [logoBuilder, setLogoBuilder] = useState<LogoBuilderValue>({ iconId: "store", color: "#138257", fontPairId: "modern" });
  const [product, setProduct] = useState({ title: "", description: "", price: "", stockQty: "" });

  useEffect(() => {
    if (!shopQ.data) return;
    setShop({ name: shopQ.data.name ?? "", description: shopQ.data.description ?? "", location: shopQ.data.location ?? "", countryCode: shopQ.data.countryCode ?? "", stateCode: shopQ.data.stateCode ?? "", address: shopQ.data.address ?? "", email: shopQ.data.contactEmail ?? shopQ.data.email ?? "", phone: shopQ.data.contactPhone ?? shopQ.data.phone ?? "" });
  }, [shopQ.data]);
  useEffect(() => { if (setup.data?.answers) setAnswers({ currencies: ["NGN"], ...setup.data.answers }); }, [setup.data?.answers]);
  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [onClose]);

  const tasks = setup.data?.tasks ?? [];
  const active = tasks.find((task) => task.id === activeId) ?? null;
  const index = active ? tasks.findIndex((task) => task.id === active.id) : -1;
  const prerequisites = active?.id === "product" ? tasks.filter((task) => task.id !== "product" && !task.complete) : [];

  async function refreshAndContinue(doneId: SetupTask["id"]) {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ["seller", "setup"] }),
      qc.invalidateQueries({ queryKey: ["seller", "shop"] }),
      qc.invalidateQueries({ queryKey: ["seller", "branding"] }),
      qc.invalidateQueries({ queryKey: ["seller", "products"] }),
    ]);
    const fresh = await setup.refetch();
    const freshTasks = fresh.data?.tasks ?? [];
    const doneIndex = freshTasks.findIndex((task) => task.id === doneId);
    const next = [...freshTasks.slice(doneIndex + 1), ...freshTasks.slice(0, doneIndex)].find((task) => !task.complete);
    if (next) {
      setActiveId(next.id);
      setError("");
    } else {
      setActiveId(null);
    }
  }

  async function saveShop(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      await apiFetch("/api/seller/shop", { method: "PATCH", body: JSON.stringify({ name: shop.name, description: shop.description, location: shop.location || null, countryCode: shop.countryCode || null, stateCode: shop.stateCode || null, address: shop.address || null, contactEmail: shop.email || null, email: shop.email || null, contactPhone: shop.phone || null, phone: shop.phone || null }) });
      toast({ title: "Shop details saved", tone: "success" });
      await refreshAndContinue("shop");
    } catch (err) { setError(err instanceof Error ? err.message : "Could not save shop details."); }
    finally { setBusy(false); }
  }

  async function saveBusiness(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      if (!answers.currencies?.length) throw new Error("Choose at least one currency to continue.");
      await apiFetch("/api/seller/setup", { method: "PATCH", body: JSON.stringify(answers) });
      toast({ title: "Business profile saved", tone: "success" });
      await refreshAndContinue("business");
    } catch (err) { setError(err instanceof Error ? err.message : "Could not save your business profile."); }
    finally { setBusy(false); }
  }

  async function saveProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (prerequisites.length) { setError(`Finish “${prerequisites[0]?.title}” before adding your first product.`); return; }
    setBusy(true); setError("");
    try {
      await apiFetch("/api/seller/products", { method: "POST", body: JSON.stringify({ title: product.title, description: product.description, price: Number(product.price), stockQty: Number(product.stockQty), status: "draft" }) });
      toast({ title: "First product added", description: "It’s saved as a draft. You can publish it when it’s ready.", tone: "success" });
      await refreshAndContinue("product");
    } catch (err) { setError(err instanceof Error ? err.message : "Could not add the product."); }
    finally { setBusy(false); }
  }

  async function back() {
    if (index <= 0) { onClose(); return; }
    const previous = [...tasks.slice(0, index)].reverse().find((task) => !task.complete);
    setActiveId(previous?.id ?? null);
    setError("");
  }

  const updateAnswer = <K extends keyof Answers>(key: K, value: Answers[K]) => setAnswers((current) => ({ ...current, [key]: value }));
  const field = (key: keyof Answers, label: string, options: [string, string][]) => (
    <Label key={key}><span>{label}</span><Select required value={String(answers[key] ?? "")} onChange={(event) => updateAnswer(key, event.target.value)}><option value="" disabled>Choose an option</option>{options.map(([value, title]) => <option key={value} value={value}>{title}</option>)}</Select></Label>
  );

  function taskForm(): ReactNode {
    if (!active) return null;
    if (active.id === "shop") return <form id="seller-onboarding-form" onSubmit={saveShop} className="grid gap-4 sm:grid-cols-2">
      <Label><span>Shop name</span><Input required minLength={2} value={shop.name} onChange={(e) => setShop((v) => ({ ...v, name: e.target.value }))} placeholder="e.g. Lagos Loom" /></Label>
      <Label><span>Contact email</span><Input required type="email" value={shop.email} onChange={(e) => setShop((v) => ({ ...v, email: e.target.value }))} placeholder="orders@yourshop.com" /></Label>
      <Label><span>Contact phone</span><Input required value={shop.phone} onChange={(e) => setShop((v) => ({ ...v, phone: e.target.value }))} placeholder="+234…" /></Label>
      <div className="sm:col-span-2"><CountryStateSelect idPrefix="onboarding-geo" countryCode={shop.countryCode} stateCode={shop.stateCode} required onChange={(value) => setShop((v) => ({ ...v, countryCode: value.countryCode, stateCode: value.stateCode, location: value.label }))} /></div>
      <Label className="sm:col-span-2"><span>What do you sell?</span><Textarea required minLength={20} rows={3} value={shop.description} onChange={(e) => setShop((v) => ({ ...v, description: e.target.value }))} placeholder="Describe your shop in at least 20 characters…" /></Label>
      <Label className="sm:col-span-2"><span>Business address</span><Textarea required rows={2} value={shop.address} onChange={(e) => setShop((v) => ({ ...v, address: e.target.value }))} placeholder="Street, city…" /></Label>
    </form>;
    if (active.id === "business") return <form id="seller-onboarding-form" onSubmit={saveBusiness} className="grid gap-4 sm:grid-cols-2">
      {field("categoryFocus", "Main product category", [["fashion", "Fashion"], ["beauty", "Beauty and personal care"], ["home", "Home and living"], ["electronics", "Electronics"], ["food", "Food and groceries"], ["other", "Other"]])}
      {field("sellingExperience", "Selling experience", [["first_time", "I’m new to selling"], ["some", "I have some experience"], ["pro", "I sell professionally"]])}
      {field("fulfillmentMethod", "How will you fulfill orders?", [["self_ship", "I’ll deliver or ship orders"], ["pickup", "Customers will pick up"], ["courier", "I’ll use a courier"]])}
      {field("weeklyOrders", "Expected weekly orders", [["0-50", "0–50 orders"], ["51-100", "51–100 orders"], ["101-1000", "101–1,000 orders"], ["1001+", "More than 1,000"]])}
      {field("staffCount", "Team size", [["none", "Just me"], ["1-3", "1–3 people"], ["4-5", "4–5 people"], ["6-10", "6–10 people"], ["11+", "11 or more"]])}
      {field("physicalStores", "Physical shop locations", [["none", "Online only"], ["1", "1 location"], ["2", "2 locations"], ["3", "3 locations"], ["4+", "4 or more"]])}
      <fieldset className="space-y-2 sm:col-span-2"><legend className="text-sm font-medium">Currencies you plan to use</legend><div className="flex flex-wrap gap-2">{CURRENCIES.map((currency) => <label key={currency} className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-border px-3 py-2 text-sm"><input type="checkbox" checked={(answers.currencies ?? []).includes(currency)} onChange={(e) => updateAnswer("currencies", e.target.checked ? [...new Set([...(answers.currencies ?? []), currency])] : (answers.currencies ?? []).filter((item) => item !== currency))} />{currency}</label>)}</div></fieldset>
    </form>;
    if (active.id === "branding") return <div className="space-y-4"><div className="rounded-xl border border-border bg-muted/30 p-3 text-sm text-muted-foreground">Choose a mark and color, then save the generated logo to your shop. A preview alone won’t complete this step.</div><LogoBuilder shopName={shopQ.data?.name ?? "Your shop"} value={logoBuilder} onChange={setLogoBuilder} onGenerated={async () => { await qc.invalidateQueries({ queryKey: ["seller", "branding"] }); const saved = await brandingQ.refetch(); if (saved.data?.logoUrl || saved.data?.logoRectUrl) toast({ title: "Logo saved to your shop", tone: "success" }); }} /></div>;
    return <form id="seller-onboarding-form" onSubmit={saveProduct} className="grid max-w-xl gap-4">
      {prerequisites.length > 0 && <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-foreground">Before your first product, finish {prerequisites.map((task) => task.title).join(", ")}.</div>}
      <Label><span>Product name</span><Input required minLength={2} value={product.title} onChange={(e) => setProduct((v) => ({ ...v, title: e.target.value }))} placeholder="e.g. Ankara wrap dress" /></Label>
      <Label><span>Description</span><Textarea required rows={4} value={product.description} onChange={(e) => setProduct((v) => ({ ...v, description: e.target.value }))} placeholder="What should a customer know about it?" /></Label>
      <div className="grid gap-4 sm:grid-cols-2"><Label><span>Price (NGN)</span><Input required type="number" min="0.01" step="0.01" value={product.price} onChange={(e) => setProduct((v) => ({ ...v, price: e.target.value }))} /></Label><Label><span>Stock quantity</span><Input required type="number" min="0" step="1" value={product.stockQty} onChange={(e) => setProduct((v) => ({ ...v, stockQty: e.target.value }))} /></Label></div>
      <p className="text-xs text-muted-foreground">We’ll save this as a draft so you can add photos and publish it later.</p>
    </form>;
  }

  return <div className="fixed inset-0 z-[90] flex items-center justify-center bg-zinc-950/55 p-3 backdrop-blur-sm sm:p-6" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section role="dialog" aria-modal="true" aria-labelledby="seller-onboarding-title" className="flex max-h-[94dvh] w-full max-w-[34rem] flex-col overflow-hidden rounded-[26px] border border-border bg-card shadow-[0_24px_80px_-24px_rgba(0,0,0,.42)]">
      {setup.isLoading ? <div className="flex min-h-72 items-center justify-center text-sm text-muted-foreground"><LoaderCircle className="mr-2 h-4 w-4 animate-spin" />Loading your setup…</div> : setup.isError ? <div className="p-7 text-center"><h2 id="seller-onboarding-title" className="text-xl font-semibold text-foreground">Couldn’t load setup</h2><p className="mt-2 text-sm text-muted-foreground">Check your connection, then try again.</p><Button type="button" className="mt-5 rounded-xl" onClick={() => void setup.refetch()}>Try again</Button></div> : active ? <>
        <header className="px-6 pb-2 pt-6 sm:px-7 sm:pt-7">
          <div className="grid grid-cols-4 gap-1.5" aria-label={`Step ${index + 1} of ${tasks.length}`}>
            {tasks.map((task) => <span key={task.id} className={`h-1.5 overflow-hidden rounded-full ${task.complete || task.id === active.id ? "bg-accent" : "bg-muted"}`} />)}
          </div>
          <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
            <span><span className="font-semibold text-foreground">{String(index + 1).padStart(2, "0")}</span> / {String(tasks.length).padStart(2, "0")} &nbsp; Shop setup</span>
            <button type="button" aria-label="Close setup" onClick={onClose} className="rounded-full p-2 transition hover:bg-muted hover:text-foreground"><X className="h-4 w-4" /></button>
          </div>
        </header>
        <div key={active.id} className="px-6 pb-2 pt-3 text-center motion-safe:animate-page-enter sm:px-8">
          <div className="mx-auto grid h-11 w-11 place-items-center rounded-2xl bg-accent/10 text-accent"><Store className="h-5 w-5" aria-hidden /></div>
          <p className="mx-auto mt-4 w-fit rounded-full border border-border bg-muted/40 px-3 py-1 text-[10px] font-semibold uppercase tracking-[.14em] text-muted-foreground">{active.title}</p>
          <h2 id="seller-onboarding-title" className="mt-3 text-2xl font-semibold tracking-tight text-foreground sm:text-[26px]">{active.id === "product" ? "Add your first product" : active.title}</h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">{active.description}</p>
        </div>
        <div key={`form-${active.id}`} className="min-h-0 overflow-y-auto px-6 pb-3 pt-5 motion-safe:animate-page-enter sm:px-7">
          {taskForm()}
          {error && <p role="alert" className="mt-4 rounded-xl border border-danger/20 bg-danger/5 p-3 text-sm text-danger">{error}</p>}
        </div>
        <footer className="mt-auto flex items-center justify-between gap-3 border-t border-border bg-muted/20 px-6 py-4 sm:px-7">
          <Button type="button" variant="outline" className="rounded-xl" onClick={() => void back()}><ArrowLeft className="mr-2 h-4 w-4" />Back</Button>
          {active.id === "branding" ? <Button type="button" className="rounded-xl" disabled={busy || (!brandingQ.data?.logoUrl && !brandingQ.data?.logoRectUrl)} onClick={() => void refreshAndContinue("branding")}>Continue<ArrowRight className="ml-2 h-4 w-4" /></Button> : <Button type="submit" form="seller-onboarding-form" className="rounded-xl" disabled={busy || (active.id === "product" && prerequisites.length > 0)}>{busy ? "Saving…" : "Save & continue"}<ArrowRight className="ml-2 h-4 w-4" /></Button>}
        </footer>
      </> : setup.data?.progress === 100 ? <div className="p-7 text-center sm:p-9">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"><BriefcaseBusiness className="h-6 w-6" /></div>
        <p className="mx-auto mt-5 w-fit rounded-full border border-emerald-500/20 bg-emerald-500/5 px-3 py-1 text-[10px] font-semibold uppercase tracking-[.14em] text-emerald-700 dark:text-emerald-300">Setup complete</p>
        <h2 id="seller-onboarding-title" className="mt-3 text-2xl font-semibold tracking-tight text-foreground">Your shop is ready</h2>
        <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-muted-foreground">You’ve finished the essentials. Your storefront is ready for customers.</p>
        <Button type="button" className="mt-6 w-full rounded-xl" onClick={onClose}>Go to dashboard</Button>
      </div> : <div className="p-7 text-center"><h2 id="seller-onboarding-title" className="text-xl font-semibold text-foreground">This step is unavailable</h2><p className="mt-2 text-sm text-muted-foreground">Close the window and choose an unfinished setup task.</p><Button type="button" variant="outline" className="mt-5 rounded-xl" onClick={onClose}>Close</Button></div>}
    </section>
  </div>;
}
