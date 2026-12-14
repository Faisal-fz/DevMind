import { describe, expect, it } from "vitest";
import { formatInr, getYearlyMonthlyEquivalent, getYearlySaving } from "./pricing";

describe("formatInr", () => {
  it("formats whole rupees with Indian digit grouping", () => {
    expect(formatInr(0)).toBe("₹0");
    expect(formatInr(699)).toBe("₹699");
    expect(formatInr(5999)).toBe("₹5,999");
    expect(formatInr(123456)).toBe("₹1,23,456");
  });

  it("rounds to whole rupees", () => {
    expect(formatInr(499.92)).toBe("₹500");
  });
});

describe("getYearlySaving", () => {
  it("compares the yearly price with 12 monthly payments", () => {
    // 12 × ₹699 = ₹8,388; ₹8,388 − ₹5,999 = ₹2,389, about 28.5%
    expect(getYearlySaving()).toEqual({ amount: 2389, percent: 28 });
  });
});

describe("getYearlyMonthlyEquivalent", () => {
  it("spreads the yearly price over 12 months", () => {
    // ₹5,999 / 12 ≈ ₹499.92
    expect(getYearlyMonthlyEquivalent()).toBe(500);
  });
});
