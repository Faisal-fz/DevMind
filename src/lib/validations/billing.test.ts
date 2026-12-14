import { describe, expect, it } from "vitest";
import { createSubscriptionSchema, verifySubscriptionPaymentSchema } from "./billing";

describe("createSubscriptionSchema", () => {
  it.each(["MONTHLY", "YEARLY"])("accepts %s", (plan) => {
    expect(createSubscriptionSchema.parse({ plan })).toEqual({ plan });
  });

  it.each([{ plan: "monthly" }, { plan: "WEEKLY" }, { plan: "" }, {}, null])(
    "rejects %j",
    (input) => {
      expect(createSubscriptionSchema.safeParse(input).success).toBe(false);
    },
  );
});

describe("verifySubscriptionPaymentSchema", () => {
  const valid = { paymentId: "pay_1", subscriptionId: "sub_1", signature: "abc123" };

  it("accepts the values Checkout returns and trims them", () => {
    expect(
      verifySubscriptionPaymentSchema.parse({
        paymentId: " pay_1 ",
        subscriptionId: "sub_1\n",
        signature: "\tabc123",
      }),
    ).toEqual(valid);
  });

  it.each(["paymentId", "subscriptionId", "signature"] as const)("requires %s", (field) => {
    expect(verifySubscriptionPaymentSchema.safeParse({ ...valid, [field]: "  " }).success).toBe(false);
    const missing = Object.fromEntries(Object.entries(valid).filter(([key]) => key !== field));
    expect(verifySubscriptionPaymentSchema.safeParse(missing).success).toBe(false);
  });

  it("rejects oversized values", () => {
    expect(
      verifySubscriptionPaymentSchema.safeParse({ ...valid, signature: "a".repeat(201) }).success,
    ).toBe(false);
  });

  it("rejects non-string values", () => {
    expect(verifySubscriptionPaymentSchema.safeParse({ ...valid, paymentId: 123 }).success).toBe(false);
  });
});
