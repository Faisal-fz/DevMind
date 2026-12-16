import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ options: vi.fn(), limit: vi.fn() }));

// Upstash is never called for real
vi.mock("@upstash/redis", () => ({ Redis: class {} }));
vi.mock("@upstash/ratelimit", () => ({
  Ratelimit: class {
    static slidingWindow = (requests: number, window: string) => ({ requests, window });
    limit = mocks.limit;
    constructor(options: unknown) {
      mocks.options(options);
    }
  },
}));

import {
  aiRateLimitMessage,
  checkRateLimit,
  getClientIp,
  rateLimitKey,
  rateLimitMessage,
  retryAfterSeconds,
} from "./rate-limit";

const NOW = new Date("2026-01-01T00:00:00Z").getTime();

describe("checkRateLimit", () => {
  beforeEach(() => {
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://redis.test");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "token");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("asks Redis again after a refusal instead of blocking until the window ends", async () => {
    mocks.limit.mockResolvedValueOnce({ success: false, remaining: 0, reset: NOW });
    mocks.limit.mockResolvedValueOnce({ success: true, remaining: 0, reset: NOW });

    expect((await checkRateLimit("ai", "user-1")).success).toBe(false);
    expect((await checkRateLimit("ai", "user-1")).success).toBe(true);
    expect(mocks.options).toHaveBeenCalledWith(
      expect.objectContaining({
        ephemeralCache: false,
        limiter: { requests: 20, window: "1 h" },
      }),
    );
  });
});

describe("getClientIp", () => {
  it("uses the first x-forwarded-for address", () => {
    const headers = new Headers({ "x-forwarded-for": " 1.1.1.1 , 2.2.2.2", "x-real-ip": "3.3.3.3" });
    expect(getClientIp(headers)).toBe("1.1.1.1");
  });

  it("falls back to x-real-ip, then unknown", () => {
    expect(getClientIp(new Headers({ "x-real-ip": "3.3.3.3" }))).toBe("3.3.3.3");
    expect(getClientIp(new Headers())).toBe("unknown");
  });
});

describe("rateLimitKey", () => {
  it("returns the IP alone when no email is given", () => {
    expect(rateLimitKey("1.1.1.1")).toBe("1.1.1.1");
  });

  it("hashes the email case-insensitively and never includes it raw", () => {
    const key = rateLimitKey("1.1.1.1", "User@Example.com");
    expect(key).toMatch(/^1\.1\.1\.1:[0-9a-f]{64}$/);
    expect(key).not.toContain("example");
    expect(key).toBe(rateLimitKey("1.1.1.1", "user@example.com"));
  });
});

describe("retry timing", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("rounds retry-after up and never returns less than 1 second", () => {
    expect(retryAfterSeconds(NOW + 1500)).toBe(2);
    expect(retryAfterSeconds(NOW - 5000)).toBe(1);
  });

  it("formats the wait in minutes", () => {
    expect(rateLimitMessage(NOW + 30_000)).toBe("Too many attempts. Please try again in 1 minute.");
    expect(rateLimitMessage(NOW + 10 * 60_000)).toBe("Too many attempts. Please try again in 10 minutes.");
  });

  it("names the AI limit without promising a wait", () => {
    expect(aiRateLimitMessage()).toBe(
      "You've reached the limit of 20 AI requests per hour. Please try again later.",
    );
  });

  it("uses a generic message when the reset time has passed", () => {
    expect(rateLimitMessage(NOW)).toBe("Too many attempts. Please try again later.");
  });
});
