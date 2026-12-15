import { afterEach, describe, expect, it, vi } from "vitest";
import {
  hasProAccess,
  isAiEnabled,
  isBillingEnabled,
  isGatingEnabled,
  type ProAccessFields,
} from "./access";

const now = new Date("2026-12-14T12:00:00Z");
const futureEnd = new Date("2027-01-14T12:00:00Z");
const pastEnd = new Date("2026-11-14T12:00:00Z");

function user(overrides: Partial<ProAccessFields> = {}): ProAccessFields {
  return {
    subscriptionStatus: "ACTIVE",
    currentPeriodEnd: futureEnd,
    cancelAtPeriodEnd: false,
    ...overrides,
  };
}

describe("isGatingEnabled", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("is off when the variable is unset", () => {
    vi.stubEnv("PRO_GATING_ENABLED", undefined);
    expect(isGatingEnabled()).toBe(false);
  });

  it('is on only for "true"', () => {
    vi.stubEnv("PRO_GATING_ENABLED", "true");
    expect(isGatingEnabled()).toBe(true);
  });

  it.each(["false", "", "1", "TRUE", "yes", " true"])('is off for "%s"', (value) => {
    vi.stubEnv("PRO_GATING_ENABLED", value);
    expect(isGatingEnabled()).toBe(false);
  });
});

describe("isBillingEnabled", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("is off when the variable is unset", () => {
    vi.stubEnv("BILLING_ENABLED", undefined);
    expect(isBillingEnabled()).toBe(false);
  });

  it('is on only for "true"', () => {
    vi.stubEnv("BILLING_ENABLED", "true");
    expect(isBillingEnabled()).toBe(true);
  });

  it.each(["false", "", "1", "TRUE", "yes", " true"])('is off for "%s"', (value) => {
    vi.stubEnv("BILLING_ENABLED", value);
    expect(isBillingEnabled()).toBe(false);
  });
});

describe("isAiEnabled", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('is on only for "true"', () => {
    vi.stubEnv("AI_ENABLED", "true");
    expect(isAiEnabled()).toBe(true);
  });

  it.each([undefined, "false", "", "1", "TRUE"])("is off for %s", (value) => {
    vi.stubEnv("AI_ENABLED", value);
    expect(isAiEnabled()).toBe(false);
  });
});

describe("hasProAccess", () => {
  it("is Pro for an active subscription with a future period end", () => {
    expect(hasProAccess(user(), now)).toBe(true);
  });

  it("stays Pro for an active subscription whose period end passed (renewal not synced yet)", () => {
    expect(hasProAccess(user({ currentPeriodEnd: pastEnd }), now)).toBe(true);
  });

  it("is Pro for an active subscription with no period end", () => {
    expect(hasProAccess(user({ currentPeriodEnd: null }), now)).toBe(true);
  });

  it("ends Pro at the period end once a cancellation is scheduled", () => {
    expect(hasProAccess(user({ cancelAtPeriodEnd: true }), now)).toBe(true);
    expect(hasProAccess(user({ cancelAtPeriodEnd: true, currentPeriodEnd: pastEnd }), now)).toBe(
      false,
    );
  });

  it("keeps Pro for a cancelled subscription only until the period end", () => {
    expect(hasProAccess(user({ subscriptionStatus: "CANCELLED" }), now)).toBe(true);
    expect(
      hasProAccess(user({ subscriptionStatus: "CANCELLED", currentPeriodEnd: pastEnd }), now),
    ).toBe(false);
    expect(
      hasProAccess(user({ subscriptionStatus: "HALTED", currentPeriodEnd: null }), now),
    ).toBe(false);
  });

  it("is not Pro without a paid subscription", () => {
    expect(hasProAccess(user({ subscriptionStatus: "NONE", currentPeriodEnd: null }), now)).toBe(
      false,
    );
    expect(hasProAccess(user({ subscriptionStatus: "CREATED" }), now)).toBe(false);
  });

  it("uses the current time by default", () => {
    expect(hasProAccess(user({ subscriptionStatus: "CANCELLED", currentPeriodEnd: pastEnd }))).toBe(
      false,
    );
  });
});
