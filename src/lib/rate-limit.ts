import { createHash } from "node:crypto";
import { Ratelimit, type Duration } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

export type RateLimitName =
  | "signIn"
  | "register"
  | "forgotPassword"
  | "resetPassword"
  | "resendVerification"
  | "upload"
  | "changePassword"
  | "billing"
  | "ai";

export interface RateLimitResult {
  success: boolean;
  remaining: number;
  /** Unix timestamp in milliseconds when the limit resets */
  reset: number;
}

interface RateLimitRule {
  requests: number;
  window: Duration;
}

const RATE_LIMIT_RULES: Record<RateLimitName, RateLimitRule> = {
  signIn: { requests: 5, window: "15 m" },
  register: { requests: 3, window: "1 h" },
  forgotPassword: { requests: 3, window: "1 h" },
  resetPassword: { requests: 5, window: "15 m" },
  resendVerification: { requests: 3, window: "15 m" },
  upload: { requests: 20, window: "10 m" },
  changePassword: { requests: 5, window: "15 m" },
  billing: { requests: 5, window: "1 m" },
  ai: { requests: 20, window: "1 h" },
};

// Allow the request rather than wait on a slow Upstash response
const UPSTASH_TIMEOUT_MS = 2000;

const ALLOWED: RateLimitResult = { success: true, remaining: 0, reset: 0 };

let redis: Redis | null | undefined;
const limiters = new Map<RateLimitName, Ratelimit>();

function getRedis(): Redis | null {
  if (redis !== undefined) return redis;
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  redis = url && token ? new Redis({ url, token }) : null;
  if (!redis) console.warn("Upstash Redis is not configured, so rate limiting is off.");
  return redis;
}

function getLimiter(name: RateLimitName): Ratelimit | null {
  const client = getRedis();
  if (!client) return null;

  let limiter = limiters.get(name);
  if (!limiter) {
    const { requests, window } = RATE_LIMIT_RULES[name];
    limiter = new Ratelimit({
      redis: client,
      limiter: Ratelimit.slidingWindow(requests, window),
      prefix: `devmind:ratelimit:${name}`,
      timeout: UPSTASH_TIMEOUT_MS,
      // The cache would block someone until the window ends, though a sliding window frees up sooner
      ephemeralCache: false,
    });
    limiters.set(name, limiter);
  }
  return limiter;
}

// Fails open: if Upstash is missing or down, the request is allowed
export async function checkRateLimit(
  name: RateLimitName,
  identifier: string,
): Promise<RateLimitResult> {
  const limiter = getLimiter(name);
  if (!limiter) return ALLOWED;

  try {
    const { success, remaining, reset } = await limiter.limit(identifier);
    return { success, remaining, reset };
  } catch (error) {
    console.error(`Rate limit check failed (${name}):`, error);
    return ALLOWED;
  }
}

/** Reads the current state without using up an attempt */
export async function getRateLimitReset(name: RateLimitName, identifier: string): Promise<number> {
  const limiter = getLimiter(name);
  if (!limiter) return 0;

  try {
    const { reset } = await limiter.getRemaining(identifier);
    return reset;
  } catch (error) {
    console.error(`Rate limit lookup failed (${name}):`, error);
    return 0;
  }
}

// Vercel sets x-forwarded-for with the client IP first
export function getClientIp(headers: Headers): string {
  const forwardedFor = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwardedFor || headers.get("x-real-ip")?.trim() || "unknown";
}

/** IP, plus a hash of the email when given, so emails aren't stored in Redis */
export function rateLimitKey(ip: string, email?: string): string {
  if (!email) return ip;
  const emailHash = createHash("sha256").update(email.toLowerCase()).digest("hex");
  return `${ip}:${emailHash}`;
}

export function retryAfterSeconds(reset: number): number {
  return Math.max(1, Math.ceil((reset - Date.now()) / 1000));
}

// Gives no wait: `reset` is when the window ends, often long after the next request is allowed
export function aiRateLimitMessage(): string {
  const { requests } = RATE_LIMIT_RULES.ai;
  return `You've reached the limit of ${requests} AI requests per hour. Please try again later.`;
}

export function rateLimitMessage(reset: number): string {
  if (reset <= Date.now()) return "Too many attempts. Please try again later.";
  const minutes = Math.max(1, Math.ceil(retryAfterSeconds(reset) / 60));
  return `Too many attempts. Please try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`;
}
