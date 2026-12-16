import { createHmac } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  fetch: vi.fn(),
  syncSubscription: vi.fn(),
  isWebhookEventProcessed: vi.fn(),
  recordWebhookEvent: vi.fn(),
}));

// Razorpay is never called for real
vi.mock("@/lib/razorpay", () => ({
  getWebhookRazorpay: () => ({ subscriptions: { fetch: mocks.fetch } }),
}));
vi.mock("@/lib/db/billing", () => ({ syncSubscription: mocks.syncSubscription }));
vi.mock("@/lib/db/webhook-events", () => ({
  isWebhookEventProcessed: mocks.isWebhookEventProcessed,
  recordWebhookEvent: mocks.recordWebhookEvent,
}));

import type { RazorpayWebhookPayload } from "@/types/billing";
import { handleRazorpayEvent, isRazorpayWebhookPayload, verifyWebhookSignature } from "./webhook";

const SECRET = "webhook-secret";
const BODY = JSON.stringify({ event: "subscription.charged", payload: {} });

function sign(body: string, secret = SECRET): string {
  return createHmac("sha256", secret).update(body).digest("hex");
}

describe("verifyWebhookSignature", () => {
  beforeEach(() => {
    vi.stubEnv("RAZORPAY_WEBHOOK_SECRET", SECRET);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("accepts a signature made with the webhook secret over the raw body", () => {
    expect(verifyWebhookSignature(BODY, sign(BODY))).toBe(true);
  });

  it("rejects a signature made with another secret", () => {
    expect(verifyWebhookSignature(BODY, sign(BODY, "other-secret"))).toBe(false);
  });

  it("rejects a signature for a different body", () => {
    expect(verifyWebhookSignature(`${BODY} `, sign(BODY))).toBe(false);
  });

  it("rejects a missing or empty signature", () => {
    expect(verifyWebhookSignature(BODY, null)).toBe(false);
    expect(verifyWebhookSignature(BODY, "")).toBe(false);
  });

  it("rejects everything when the secret isn't set", () => {
    vi.stubEnv("RAZORPAY_WEBHOOK_SECRET", "");

    expect(verifyWebhookSignature(BODY, sign(BODY, ""))).toBe(false);
  });
});

describe("isRazorpayWebhookPayload", () => {
  it("accepts an object with an event name", () => {
    expect(isRazorpayWebhookPayload({ event: "subscription.charged" })).toBe(true);
  });

  it.each([null, "text", 42, [], {}, { event: 1 }])("rejects %j", (value) => {
    expect(isRazorpayWebhookPayload(value)).toBe(false);
  });
});

const HANDLED_EVENTS = [
  "subscription.authenticated",
  "subscription.activated",
  "subscription.charged",
  "subscription.pending",
  "subscription.halted",
  "subscription.cancelled",
  "subscription.completed",
  "subscription.updated",
  "subscription.paused",
  "subscription.resumed",
];

function webhookPayload(event = "subscription.charged", id: unknown = "sub_1"): RazorpayWebhookPayload {
  return { event, payload: { subscription: { entity: { id } } } };
}

const fetchedSubscription = {
  id: "sub_1",
  plan_id: "plan_monthly",
  status: "active",
  current_end: 1_800_000_000,
  notes: { userId: "user-1" },
};

const synced = {
  userId: "user-1",
  status: "ACTIVE",
  plan: "MONTHLY",
  currentPeriodEnd: new Date(1_800_000_000 * 1000),
  isPro: true,
};

describe("handleRazorpayEvent", () => {
  beforeEach(() => {
    mocks.isWebhookEventProcessed.mockResolvedValue(false);
    mocks.fetch.mockResolvedValue(fetchedSubscription);
    mocks.syncSubscription.mockResolvedValue(synced);
    mocks.recordWebhookEvent.mockResolvedValue(undefined);
    vi.spyOn(console, "info").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it.each(HANDLED_EVENTS)("re-fetches, syncs and records %s", async (event) => {
    await expect(handleRazorpayEvent("evt_1", webhookPayload(event))).resolves.toBe("handled");

    expect(mocks.isWebhookEventProcessed).toHaveBeenCalledWith("evt_1");
    expect(mocks.fetch).toHaveBeenCalledWith("sub_1");
    expect(mocks.syncSubscription).toHaveBeenCalledWith({
      id: "sub_1",
      plan_id: "plan_monthly",
      status: "active",
      current_end: 1_800_000_000,
      notes: { userId: "user-1" },
    });
    expect(mocks.recordWebhookEvent).toHaveBeenCalledWith("evt_1", event);
  });

  it("records the event only after the sync", async () => {
    await handleRazorpayEvent("evt_1", webhookPayload());

    const syncOrder = mocks.syncSubscription.mock.invocationCallOrder[0];
    const recordOrder = mocks.recordWebhookEvent.mock.invocationCallOrder[0];
    expect(syncOrder).toBeLessThan(recordOrder);
  });

  it("does nothing for an event ID that's already recorded", async () => {
    mocks.isWebhookEventProcessed.mockResolvedValue(true);

    await expect(handleRazorpayEvent("evt_1", webhookPayload())).resolves.toBe("duplicate");
    expect(mocks.fetch).not.toHaveBeenCalled();
    expect(mocks.syncSubscription).not.toHaveBeenCalled();
    expect(mocks.recordWebhookEvent).not.toHaveBeenCalled();
  });

  it.each(["payment.captured", "invoice.paid", "subscription.unknown"])(
    "ignores %s without recording it",
    async (event) => {
      await expect(handleRazorpayEvent("evt_1", webhookPayload(event))).resolves.toBe("ignored");
      expect(mocks.isWebhookEventProcessed).not.toHaveBeenCalled();
      expect(mocks.fetch).not.toHaveBeenCalled();
      expect(mocks.recordWebhookEvent).not.toHaveBeenCalled();
      expect(console.info).toHaveBeenCalled();
    },
  );

  it.each([null, "", 42])("ignores a subscription event with subscription ID %j", async (id) => {
    await expect(
      handleRazorpayEvent("evt_1", webhookPayload("subscription.charged", id)),
    ).resolves.toBe("ignored");
    expect(mocks.fetch).not.toHaveBeenCalled();
    expect(mocks.recordWebhookEvent).not.toHaveBeenCalled();
  });

  it("ignores a subscription event with no subscription in the payload", async () => {
    await expect(handleRazorpayEvent("evt_1", { event: "subscription.charged" })).resolves.toBe(
      "ignored",
    );
    expect(mocks.fetch).not.toHaveBeenCalled();
  });

  it("records and logs an event for a subscription no user owns", async () => {
    mocks.syncSubscription.mockResolvedValue(null);

    await expect(handleRazorpayEvent("evt_1", webhookPayload())).resolves.toBe("handled");
    expect(mocks.recordWebhookEvent).toHaveBeenCalledWith("evt_1", "subscription.charged");
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining("sub_1"));
  });

  it("ignores and logs a subscription Razorpay doesn't know, without recording it", async () => {
    mocks.fetch.mockRejectedValue({
      statusCode: 400,
      error: { code: "BAD_REQUEST_ERROR", description: "The id provided does not exist" },
    });

    await expect(handleRazorpayEvent("evt_1", webhookPayload())).resolves.toBe("ignored");
    expect(mocks.syncSubscription).not.toHaveBeenCalled();
    expect(mocks.recordWebhookEvent).not.toHaveBeenCalled();
    expect(console.error).toHaveBeenCalledWith(expect.stringContaining("sub_1"));
  });

  it("rethrows without recording when the Razorpay fetch fails", async () => {
    const error = new Error("Razorpay is down");
    mocks.fetch.mockRejectedValue(error);

    await expect(handleRazorpayEvent("evt_1", webhookPayload())).rejects.toBe(error);
    expect(mocks.syncSubscription).not.toHaveBeenCalled();
    expect(mocks.recordWebhookEvent).not.toHaveBeenCalled();
  });

  it("rethrows without recording when the sync fails", async () => {
    const error = new Error("Database is down");
    mocks.syncSubscription.mockRejectedValue(error);

    await expect(handleRazorpayEvent("evt_1", webhookPayload())).rejects.toBe(error);
    expect(mocks.recordWebhookEvent).not.toHaveBeenCalled();
  });
});
