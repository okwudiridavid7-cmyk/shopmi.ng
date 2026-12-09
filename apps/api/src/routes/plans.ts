import { Router } from "express";
import { prisma } from "../db/prisma";
import { decimalToNumber } from "../lib/serialize";
import { isBillingEnabled } from "../lib/platformSettings";
import { cached, CACHE_KEYS, setPublicCache } from "../lib/cache";

export const plansRouter = Router();

/** Public: active pricing plans (Yomi / Lemi / Dami). */
plansRouter.get("/", async (_req, res, next) => {
  try {
    const body = await cached(CACHE_KEYS.plans, 120, async () => {
      const billingEnabled = await isBillingEnabled();
      if (!billingEnabled) {
        return { billingEnabled: false, plans: [] as ReturnType<typeof mapPlan>[] };
      }
      const plans = await prisma.plan.findMany({
        where: { active: true },
        orderBy: { price: "asc" },
      });
      return { billingEnabled: true, plans: plans.map(mapPlan) };
    });
    setPublicCache(res, 60);
    return res.json(body);
  } catch (err) {
    return next(err);
  }
});

function mapPlan(p: {
  id: string;
  name: string;
  slug: string;
  price: { toString(): string } | number | string;
  currency: string;
  productLimit: number | null;
  featureFlags: unknown;
  trialDays: number;
  active: boolean;
}) {
  return {
    id: p.id,
    name: p.name,
    slug: p.slug,
    price: decimalToNumber(p.price),
    currency: p.currency,
    productLimit: p.productLimit,
    featureFlags: (p.featureFlags as Record<string, unknown>) ?? {},
    trialDays: p.trialDays,
    active: p.active,
  };
}
