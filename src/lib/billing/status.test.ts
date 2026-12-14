import { describe, expect, it, vi } from "vitest";
import { computeIsPro, mapRazorpayStatus } from "./status";

describe("mapRazorpayStatus", () => {
  it.each([
    ["created", "CREATED"],
    ["authenticated", "CREATED"],
    ["active", "ACTIVE"],
    ["pending", "PENDING"],
    ["halted", "HALTED"],
    ["paused", "HALTED"],
    ["cancelled", "CANCELLED"],
    ["completed", "COMPLETED"],
    ["expired", "NONE"],
  ])("maps %s to %s", (razorpayStatus, expected) => {
    expect(mapRazorpayStatus(razorpayStatus)).toBe(expected);
  });

  it("maps an unknown status to NONE and logs it", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});

    expect(mapRazorpayStatus("something-new")).toBe("NONE");
    expect(error).toHaveBeenCalledWith(expect.stringContaining("something-new"));
  });

  it("doesn't match statuses in a different case", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});

    expect(mapRazorpayStatus("ACTIVE")).toBe("NONE");
  });
});

describe("computeIsPro", () => {
  const now = new Date("2026-12-14T12:00:00Z");
  const future = new Date("2027-01-14T12:00:00Z");
  const past = new Date("2026-11-14T12:00:00Z");

  it.each(["ACTIVE", "PENDING"] as const)("is Pro while %s, even without a period end", (status) => {
    expect(computeIsPro(status, null, now)).toBe(true);
    expect(computeIsPro(status, past, now)).toBe(true);
  });

  it.each(["HALTED", "CANCELLED", "COMPLETED"] as const)(
    "keeps Pro while %s only until the period ends",
    (status) => {
      expect(computeIsPro(status, future, now)).toBe(true);
      expect(computeIsPro(status, past, now)).toBe(false);
      expect(computeIsPro(status, now, now)).toBe(false);
      expect(computeIsPro(status, null, now)).toBe(false);
    },
  );

  it.each(["ACTIVE", "PENDING"] as const)(
    "keeps Pro while %s with a cancellation scheduled only until the period ends",
    (status) => {
      expect(computeIsPro(status, future, now, true)).toBe(true);
      expect(computeIsPro(status, past, now, true)).toBe(false);
      expect(computeIsPro(status, now, now, true)).toBe(false);
      expect(computeIsPro(status, null, now, true)).toBe(false);
    },
  );

  it.each(["HALTED", "CANCELLED", "COMPLETED"] as const)(
    "ignores a scheduled cancellation while %s",
    (status) => {
      expect(computeIsPro(status, future, now, true)).toBe(true);
      expect(computeIsPro(status, past, now, true)).toBe(false);
    },
  );

  it.each(["NONE", "CREATED"] as const)("is never Pro while %s", (status) => {
    expect(computeIsPro(status, future, now)).toBe(false);
    expect(computeIsPro(status, null, now)).toBe(false);
  });
});
