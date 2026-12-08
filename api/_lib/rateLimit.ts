export interface RateLimitDecision {
  allowed: boolean;
  limit: number;
  remaining: number;
  retryAfterSeconds: number;
  backend: "upstash-redis" | "memory";
}

interface BucketEntry {
  timestamps: number[];
}

const buckets = new Map<string, BucketEntry>();
const MAX_BUCKETS = 2000;

/**
 * Extracts client IP safely from Vercel / Express request headers.
 */
export function getClientIp(
  headers?: Record<string, string | string[] | undefined>,
  remoteAddress?: string
): string {
  const forwarded = headers?.["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.trim().length > 0) {
    return forwarded.split(",")[0].trim();
  }
  if (Array.isArray(forwarded) && forwarded.length > 0) {
    return String(forwarded[0]).split(",")[0].trim();
  }
  const realIp = headers?.["x-real-ip"];
  if (typeof realIp === "string" && realIp.trim().length > 0) {
    return realIp.trim();
  }
  return remoteAddress || "unknown-client";
}

/**
 * Verifies browser Origin headers match the serving Host or configured APP_URL.
 * Rejects unauthorized cross-origin POST calls while permitting same-origin and non-browser requests.
 */
export function verifySameOrigin(
  headers?: Record<string, string | string[] | undefined>
): boolean {
  const originHeader = headers?.["origin"];
  const origin = Array.isArray(originHeader) ? originHeader[0] : originHeader;
  if (!origin) return true;

  let originHost = "";
  try {
    originHost = new URL(origin).host.toLowerCase();
  } catch {
    return false;
  }

  const hostHeader = headers?.["x-forwarded-host"] || headers?.["host"];
  const host = (Array.isArray(hostHeader) ? hostHeader[0] : hostHeader || "")
    .toLowerCase()
    .trim();

  if (host && originHost === host) {
    return true;
  }

  const appUrl = process.env.APP_URL;
  if (appUrl && appUrl !== "MY_APP_URL") {
    try {
      if (new URL(appUrl).host.toLowerCase() === originHost) {
        return true;
      }
    } catch {
      // Ignore invalid APP_URL
    }
  }

  return false;
}

/**
 * In-memory sliding-window rate limiter fallback.
 */
export function checkRateLimit(
  key: string,
  limit = 20,
  windowMs = 60_000,
  now = Date.now()
): RateLimitDecision {
  if (buckets.size > MAX_BUCKETS) {
    for (const [k, entry] of buckets.entries()) {
      const fresh = entry.timestamps.filter((ts) => now - ts < windowMs);
      if (fresh.length === 0) {
        buckets.delete(k);
      } else {
        entry.timestamps = fresh;
      }
    }
  }

  const entry = buckets.get(key) ?? { timestamps: [] };
  entry.timestamps = entry.timestamps.filter((ts) => now - ts < windowMs);

  if (entry.timestamps.length >= limit) {
    const oldest = entry.timestamps[0];
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((oldest + windowMs - now) / 1000)
    );
    buckets.set(key, entry);
    return {
      allowed: false,
      limit,
      remaining: 0,
      retryAfterSeconds,
      backend: "memory",
    };
  }

  entry.timestamps.push(now);
  buckets.set(key, entry);
  return {
    allowed: true,
    limit,
    remaining: Math.max(0, limit - entry.timestamps.length),
    retryAfterSeconds: 0,
    backend: "memory",
  };
}

/**
 * Distributed rate limiter using Upstash Redis REST API when configured,
 * falling back cleanly to the in-memory sliding-window limiter.
 */
export async function checkDistributedRateLimit(
  key: string,
  limit = 20,
  windowMs = 60_000
): Promise<RateLimitDecision> {
  const redisUrl = process.env.UPSTASH_REDIS_REST_URL;
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN;

  if (!redisUrl || !redisToken) {
    return checkRateLimit(key, limit, windowMs);
  }

  const windowSeconds = Math.max(1, Math.ceil(windowMs / 1000));
  const bucketSlot = Math.floor(Date.now() / windowMs);
  const redisKey = `rl:${key}:${bucketSlot}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2000);

  try {
    const res = await fetch(`${redisUrl.replace(/\/$/, "")}/pipeline`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${redisToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify([
        ["INCR", redisKey],
        ["EXPIRE", redisKey, windowSeconds],
      ]),
      signal: controller.signal,
    });

    if (!res.ok) {
      return checkRateLimit(key, limit, windowMs);
    }

    const payload = (await res.json()) as Array<{ result?: number }>;
    const count = Number(payload?.[0]?.result ?? 1);
    const allowed = count <= limit;

    return {
      allowed,
      limit,
      remaining: Math.max(0, limit - count),
      retryAfterSeconds: allowed ? 0 : windowSeconds,
      backend: "upstash-redis",
    };
  } catch {
    return checkRateLimit(key, limit, windowMs);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Clears all in-memory rate limit buckets (intended for automated tests).
 */
export function resetRateLimiter(): void {
  buckets.clear();
}
