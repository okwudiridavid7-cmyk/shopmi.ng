"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  BriefcaseBusiness,
  Check,
  ChevronRight,
  CreditCard,
  ExternalLink,
  Package,
  Palette,
  Settings,
  ShoppingBag,
  Store,
} from "lucide-react";
import {
  AdminHero,
  AdminHeroMetric,
} from "@/components/dashboard/admin/admin-hero";
import { AdminMetricCard } from "@/components/dashboard/admin/admin-metric-card";
import {
  AdminPeriodToggle,
  type AdminPeriod,
} from "@/components/dashboard/admin/admin-period-toggle";
import { OverviewChart } from "@/components/dashboard/overview-chart";
import { QuickActions } from "@/components/dashboard/quick-actions";
import { EmptyState, QueryErrorState } from "@/components/empty-state";
import { SkeletonLines } from "@/components/skeleton";
import { SellerPlanBanner } from "@/components/seller-plan-banner";
import { apiFetch, formatMoney, formatMoneyCompact } from "@/lib/api";
import { firstNameFromUser } from "@/lib/auth-redirect";
import { buildPublicShopUrl } from "@/lib/shop-url";
import { useAuth } from "@/hooks/use-auth";
import {
  useSellerAnalytics,
  useSellerPlan,
  useSellerTodaySummary,
} from "@/hooks/use-seller";
import { SellerSetupModal } from "@/components/dashboard/seller-setup-modal";

type SetupTaskId = "shop" | "business" | "branding" | "product";
type SetupTask = { id: SetupTaskId; title: string; description: string; href: string; complete: boolean };

export default function SellerOverviewPage() {
  const { user } = useAuth();
  const [period, setPeriod] = useState<AdminPeriod>("month");
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [activeSetupTask, setActiveSetupTask] = useState<SetupTaskId | null>(null);
  const analytics = useSellerAnalytics(period, selectedDay);
  const todayAnalytics = useSellerTodaySummary();
  const plan = useSellerPlan();
  const setup = useQuery({
    queryKey: ["seller", "setup"],
    queryFn: () => apiFetch<{ progress: number; tasks: SetupTask[] }>("/api/seller/setup"),
  });

  const a = analytics.data;
  const today = todayAnalytics.data;
  const firstName = firstNameFromUser(user?.name, user?.email);
  const loading = analytics.isLoading || plan.isLoading;

  const chartData = useMemo(
    () =>
      (a?.salesOverTime ?? []).map((row) => ({
        date: row.date,
        value: row.revenue,
      })),
    [a?.salesOverTime]
  );

  const planHint = plan.data
    ? plan.data.trialActive
      ? `Trial · ${plan.data.trialDaysLeft}d left`
      : plan.data.plan?.name ?? "Plan"
    : "-";

  if (analytics.isError && !a) {
    return (
      <QueryErrorState
        error={analytics.error}
        onRetry={() => {
          void analytics.refetch();
        }}
      />
    );
  }

  if (loading && !a) {
    return <SkeletonLines count={5} />;
  }

  const currency = today?.currency ?? a?.currency ?? "NGN";
  const productCount = a?.totals.productCount ?? 0;

  const periodName = selectedDay ?? period;
  const avgOrder =
    (a?.totals.orderCount ?? 0) > 0
      ? formatMoney((a?.totals.revenue ?? 0) / a!.totals.orderCount, currency)
      : formatMoney(0, currency);
  const productLimit = plan.data?.plan?.productLimit ?? null;
  const setupPercent = setup.data?.progress ?? 0;

  return (
    <div className="space-y-6" data-stagger>
      {setupPercent < 100 && (
        <section data-tour="seller-setup" className="rounded-2xl border border-accent/20 bg-gradient-to-r from-accent/10 via-card to-card p-5 shadow-sm sm:p-6" aria-label="Shop setup progress">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-4">
              <div className="relative grid h-16 w-16 shrink-0 place-items-center rounded-full" style={{ background: `conic-gradient(var(--color-accent) ${setupPercent * 3.6}deg, var(--color-muted) 0deg)` }} aria-label={`${setupPercent}% complete`}>
                <div className="grid h-[3.25rem] w-[3.25rem] place-items-center rounded-full bg-card text-sm font-bold tabular-nums text-foreground">{setupPercent}%</div>
              </div>
              <div className="min-w-0"><p className="text-xs font-bold uppercase tracking-[0.14em] text-accent">Shop setup</p><h2 className="mt-1 text-lg font-semibold text-foreground">Finish setting up your shop</h2><p className="mt-1 text-sm text-muted-foreground">Add your business details, branding, and first product to get ready for customers.</p></div>
            </div>
            <button type="button" disabled={!setup.data?.tasks.some((item) => !item.complete)} onClick={() => { const task = setup.data?.tasks.find((item) => !item.complete); if (task) setActiveSetupTask(task.id); }} className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-lg bg-accent px-5 text-sm font-semibold text-accent-foreground shadow-sm transition hover:bg-accent/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50">Continue <ArrowRight className="h-4 w-4" /></button>
          </div>
          <div className="mt-5 grid gap-2 sm:grid-cols-2">
            {(setup.data?.tasks ?? []).map((task) => {
              const Icon = task.id === "business" ? BriefcaseBusiness : task.id === "branding" ? Palette : task.id === "product" ? Package : Store;
              const contents = <><span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${task.complete ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" : "bg-accent/10 text-accent"}`}>{task.complete ? <Check className="h-4 w-4" /> : <Icon className="h-4 w-4" />}</span><span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold text-foreground">{task.title}</span><span className="mt-1 block line-clamp-2 text-xs leading-5 text-muted-foreground">{task.description}</span></span>{!task.complete && <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />}</>;
              return task.complete
                ? <div key={task.id} aria-label={`${task.title}, complete`} className="flex items-center gap-3 rounded-xl border border-emerald-500/15 bg-card/70 p-3">{contents}</div>
                : <button key={task.id} type="button" onClick={() => setActiveSetupTask(task.id)} className="group flex min-w-0 items-center gap-3 rounded-xl border border-border bg-card/80 p-3 text-left transition hover:border-accent/40 hover:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{contents}</button>;
            })}
          </div>
        </section>
      )}
      {activeSetupTask && <SellerSetupModal initialTaskId={activeSetupTask} onClose={() => setActiveSetupTask(null)} />}
      <AdminHero
        tourTarget="seller-overview"
        firstName={firstName}
        subtitle="Here's what's happening in your shop today."
        badges={[
          {
            icon: <Store className="h-3.5 w-3.5" aria-hidden />,
            label: plan.data?.tenant?.name ?? "Seller",
          },
        ]}
        selectedDay={selectedDay}
        onSelectedDayChange={setSelectedDay}
        trailing={
          selectedDay ? null : (
            <AdminPeriodToggle tone="onInk" value={period} onChange={setPeriod} />
          )
        }
        metrics={
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4" data-stagger>
            <AdminHeroMetric
              featured
              label="Today's revenue"
              value={formatMoney(today?.revenue ?? 0, currency)}
              icon={<ShoppingBag className="h-4 w-4" aria-hidden />}
            />
            <AdminHeroMetric
              label="Today's orders"
              value={String(today?.orderCount ?? 0)}
              icon={<Package className="h-4 w-4" aria-hidden />}
            />
            <AdminHeroMetric
              label="Live products"
              value={String(productCount)}
              icon={<Package className="h-4 w-4" aria-hidden />}
            />
            <AdminHeroMetric
              label="Plan"
              value={planHint}
              hint={
                productLimit != null
                  ? `${plan.data!.liveCount}/${productLimit} live`
                  : undefined
              }
              progress={
                productLimit ? (plan.data?.liveCount ?? 0) / productLimit : undefined
              }
              icon={<CreditCard className="h-4 w-4" aria-hidden />}
            />
          </div>
        }
      />

      {plan.data && (
        <SellerPlanBanner
          trialActive={plan.data.trialActive}
          daysLeft={plan.data.daysLeft}
          paidUntil={plan.data.planExpiresAt}
          lapsed={plan.data.lapsed}
          planName={plan.data.plan?.name ?? null}
          liveCount={plan.data.liveCount}
          pausedCount={plan.data.pausedCount}
          productLimit={productLimit}
        />
      )}

      <div className="grid gap-4 xl:grid-cols-3">
        <OverviewChart
          className="xl:col-span-2"
          title="Revenue"
          total={formatMoney(a?.totals.revenue ?? 0, currency)}
          description={`Paid sales · ${periodName}`}
          data={chartData}
          valueLabel="Revenue"
          formatValue={(n) => formatMoney(n, currency)}
          formatTick={(n) => formatMoneyCompact(n, currency)}
          fillDays={selectedDay || period === "today" ? undefined : period === "week" ? 7 : 30}
          emptyMessage="No revenue yet"
        />
        <QuickActions
          actions={[
            {
              href: "/seller/products",
              label: "Add product",
              icon: Package,
              variant: "primary",
            },
            {
              href: plan.data?.tenant?.slug
                ? buildPublicShopUrl(plan.data.tenant.slug)
                : "/seller/website",
              label: "View store",
              icon: ExternalLink,
              external: !!plan.data?.tenant?.slug,
            },
            { href: "/seller/orders", label: "Orders", icon: ShoppingBag },
            {
              href: "/seller/website?tab=branding",
              label: "Branding",
              icon: Palette,
            },
            { href: "/seller/settings", label: "Settings", icon: Settings },
          ]}
        />
      </div>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Period insights
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" data-stagger>
          <AdminMetricCard
            label="Paid orders"
            value={String(a?.totals.orderCount ?? 0)}
            type="orders"
            hint={`${a?.totals.allOrderCount ?? a?.totals.orderCount ?? 0} total created`}
            help="Paid/fulfilled orders in this window"
          />
          <AdminMetricCard
            label="Avg order value"
            value={avgOrder}
            type="revenue"
            help="Average value of paid orders in this window"
          />
          <AdminMetricCard
            label="Conversion"
            value={`${a?.totals.conversionRate ?? 0}%`}
            type="pending"
            help="Share of checkouts that completed payment"
          />
          <AdminMetricCard
            label="Awaiting payment"
            value={String(a?.totals.pendingOrderCount ?? 0)}
            type="plan"
            help="Orders still pending payment"
          />
        </div>
      </section>

      {!loading && a && a.totals.orderCount === 0 && (
        <EmptyState
          kind="orders"
          title="No sales in this period"
          actionLabel="Add a product"
          actionHref="/seller/products"
          icon={Package}
        />
      )}

    </div>
  );
}
