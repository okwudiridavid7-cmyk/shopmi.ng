import type { Response } from "express";
import { getRedisConnection } from "../queue/connection";

type MemEntry = { value: unknown; exp: number };

const memory = new Map<string, MemEntry>();
const REDIS_BUDGET_MS = 40;

function memGet<T>(key: string): T | undefined {
  const hit = memory.get(key);
  if (!hit) return undefined;
  if (hit.exp <= Date.now()) {
    memory.delete(key);
    return undefined;
  }
  return hit.value as T;
}

function memSet(key: string, value: unknown, ttlSec: number) {
  memory.set(key, { value, exp: Date.now() + ttlSec * 1000 });
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("cache-timeout")), ms);
    promise.then(
      (v) => {
        clearTimeout(t);
        resolve(v);
      },
      (err) => {
        clearTimeout(t);
        reject(err);
      }
    );
  });
}

/**
 * L1 process memory + Redis. Memory is consulted first so hot GETs never wait
 * on Redis. Redis is budgeted so a slow/down instance cannot stall the API.
 */
export async function cached<T>(
  key: string,
  ttlSec: number,
  load: () => Promise<T>
): Promise<T> {
  const local = memGet<T>(key);
  if (local !== undefined) return local;

  const redis = getRedisConnection();
  try {
    const hit = await withTimeout(redis.get(key), REDIS_BUDGET_MS);
    if (hit) {
      const parsed = JSON.parse(hit) as T;
      memSet(key, parsed, Math.min(ttlSec, 30));
      return parsed;
    }
  } catch {
    // miss / parse / redis error / timeout → load
  }

  const value = await load();
  memSet(key, value, Math.min(ttlSec, 30));
  try {
    void withTimeout(
      redis.set(key, JSON.stringify(value), "EX", ttlSec),
      REDIS_BUDGET_MS
    ).catch(() => undefined);
  } catch {
    // ignore write failures
  }
  return value;
}

export async function invalidateCache(...keys: string[]): Promise<void> {
  if (keys.length === 0) return;
  for (const key of keys) memory.delete(key);
  try {
    await withTimeout(getRedisConnection().del(...keys), REDIS_BUDGET_MS);
  } catch {
    // ignore
  }
}

/** Browser/CDN caching for anonymous, non-personalised GET responses. */
export function setPublicCache(res: Response, maxAgeSec: number, swrSec = maxAgeSec * 5): void {
  res.setHeader(
    "Cache-Control",
    `public, max-age=${maxAgeSec}, stale-while-revalidate=${swrSec}`
  );
}

export const CACHE_KEYS = {
  tenantsConfig: "cache:tenants:config:v1",
  categoriesFlat: "cache:catalog:categories:flat:v1",
  categoriesTree: "cache:catalog:categories:tree:v1",
  brands: "cache:catalog:brands:v1",
  locations: "cache:catalog:locations:v1",
  shops: (limit: number) => `cache:shops:list:${limit}:v1`,
  homepageBanners: "cache:catalog:homepage-banners:v1",
  sitemap: "cache:catalog:sitemap:v1",
  plans: "cache:plans:active:v1",
  geoCountries: "cache:geo:countries:v1",
  geoStates: (iso2: string) => `cache:geo:states:${iso2}:v1`,
} as const;

/** Test helper. */
export function resetMemoryCache() {
  memory.clear();
}
