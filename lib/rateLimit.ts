import { logEvent } from "./observability/logger";

interface RateLimitBucket {
  timestamps: number[];
}

/**
 * Process-local in-memory rate limiter (used for local dev and strict outage fallback).
 */
const buckets = new Map<string, RateLimitBucket>();
const MAX_BUCKETS = 10_000;
let lastPruneAt = 0;

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
  backend?: "upstash" | "memory" | "memory_fallback";
}

function pruneExpiredBuckets(windowMs: number, now: number): void {
  if (now - lastPruneAt < windowMs && buckets.size < MAX_BUCKETS) return;
  lastPruneAt = now;
  const cutoff = now - windowMs;
  for (const [key, bucket] of buckets.entries()) {
    const active = bucket.timestamps.filter((t) => t > cutoff);
    if (active.length === 0) {
      buckets.delete(key);
    } else {
      bucket.timestamps = active;
    }
  }
  if (buckets.size >= MAX_BUCKETS) {
    const oldestKey = buckets.keys().next().value;
    if (oldestKey) buckets.delete(oldestKey);
  }
}

export function checkRateLimit(
  key: string,
  limit = 60,
  windowMs = 60_000,
  now = Date.now()
): RateLimitResult {
  pruneExpiredBuckets(windowMs, now);
  const cutoff = now - windowMs;
  const bucket = buckets.get(key) ?? { timestamps: [] };
  bucket.timestamps = bucket.timestamps.filter((t) => t > cutoff);

  if (bucket.timestamps.length >= limit) {
    const oldest = bucket.timestamps[0] ?? now;
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    buckets.set(key, bucket);
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds,
      backend: "memory"
    };
  }

  bucket.timestamps.push(now);
  buckets.set(key, bucket);
  return {
    allowed: true,
    remaining: Math.max(0, limit - bucket.timestamps.length),
    retryAfterSeconds: 0,
    backend: "memory"
  };
}

/**
 * Shared Upstash Redis REST rate limiter.
 * Falls back to strict in-memory limiting (never unlimited) if Redis is unavailable or unconfigured.
 */
export async function checkRateLimitDistributed(
  key: string,
  limit = 60,
  windowMs = 60_000,
  options?: {
    redisUrl?: string;
    redisToken?: string;
    fetchFn?: typeof fetch;
  }
): Promise<RateLimitResult> {
  const redisUrl = (options?.redisUrl ?? process.env.UPSTASH_REDIS_REST_URL)?.trim().replace(/\/$/, "");
  const redisToken = (options?.redisToken ?? process.env.UPSTASH_REDIS_REST_TOKEN)?.trim();
  const fetchFn = options?.fetchFn ?? fetch;

  if (!redisUrl || !redisToken) {
    return checkRateLimit(key, limit, windowMs);
  }

  const redisKey = `br:rl:${key}`;
  try {
    const res = await fetchFn(`${redisUrl}/pipeline`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${redisToken}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify([
        ["INCR", redisKey],
        ["PTTL", redisKey]
      ]),
      signal: typeof AbortSignal !== "undefined" && "timeout" in AbortSignal ? AbortSignal.timeout(2500) : undefined
    });

    if (!res.ok) {
      throw new Error(`Upstash HTTP ${res.status}`);
    }

    const data = (await res.json()) as Array<{ result?: number; error?: string }>;
    const count = Number(data?.[0]?.result ?? 0);
    const pttl = Number(data?.[1]?.result ?? -1);

    if (pttl < 0) {
      await fetchFn(`${redisUrl}/pexpire/${encodeURIComponent(redisKey)}/${windowMs}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${redisToken}` },
        signal: typeof AbortSignal !== "undefined" && "timeout" in AbortSignal ? AbortSignal.timeout(2000) : undefined
      }).catch(() => {});
    }

    const effectiveTtlMs = pttl > 0 ? pttl : windowMs;
    const retryAfterSeconds = Math.max(1, Math.ceil(effectiveTtlMs / 1000));

    return {
      allowed: count <= limit,
      remaining: Math.max(0, limit - count),
      retryAfterSeconds: count <= limit ? 0 : retryAfterSeconds,
      backend: "upstash"
    };
  } catch (err) {
    logEvent("error", "ratelimit.redis_unavailable", {
      key,
      error: err instanceof Error ? err.message : "Redis connection failed"
    });
    // Strict fallback: never allow unlimited requests during Redis outage
    const strictLimit = Math.max(1, Math.floor(limit / 2));
    const fallback = checkRateLimit(`fallback:${key}`, strictLimit, windowMs);
    return { ...fallback, backend: "memory_fallback" };
  }
}

export function getClientIp(headers: Headers): string {
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp && /^[a-fA-F0-9:.]{3,45}$/.test(realIp)) {
    return realIp;
  }
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first && /^[a-fA-F0-9:.]{3,45}$/.test(first)) {
      return first;
    }
  }
  return "local";
}
