import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import type Razorpay from "razorpay";
import { getRazorpay, getWebhookRazorpay } from "./razorpay";

// Reads the real SDK's axios instance, so an SDK update that moves it fails here instead of in production
function getTimeout(client: Razorpay): number | undefined {
  return (client.api as unknown as { rq: { defaults: { timeout?: number } } }).rq.defaults.timeout;
}

describe("Razorpay clients", () => {
  beforeEach(() => {
    vi.stubEnv("RAZORPAY_KEY_ID", "rzp_test_key");
    vi.stubEnv("RAZORPAY_KEY_SECRET", "secret");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("gives up on a request after 10 seconds", () => {
    expect(getTimeout(getRazorpay())).toBe(10_000);
  });

  it("gives up sooner in the webhook, which has 5 seconds to answer", () => {
    expect(getTimeout(getWebhookRazorpay())).toBe(3_000);
  });

  it("reuses each client", () => {
    expect(getRazorpay()).toBe(getRazorpay());
    expect(getWebhookRazorpay()).toBe(getWebhookRazorpay());
    expect(getWebhookRazorpay()).not.toBe(getRazorpay());
  });
});
