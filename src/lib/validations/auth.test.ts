import { describe, expect, it } from "vitest";
import { emailSchema, registerSchema, resetPasswordSchema } from "./auth";

describe("emailSchema", () => {
  it("trims and lowercases emails", () => {
    expect(emailSchema.parse("  User@Example.COM ")).toBe("user@example.com");
  });

  it("rejects invalid emails", () => {
    expect(emailSchema.safeParse("not-an-email").success).toBe(false);
  });
});

describe("registerSchema", () => {
  const valid = {
    name: "Ada",
    email: "ada@example.com",
    password: "password123",
    confirmPassword: "password123",
  };

  it("accepts valid input", () => {
    expect(registerSchema.safeParse(valid).success).toBe(true);
  });

  it("reports mismatched passwords on confirmPassword", () => {
    const result = registerSchema.safeParse({ ...valid, confirmPassword: "different1" });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(["confirmPassword"]);
  });

  it("enforces 8 to 72 character passwords", () => {
    const short = "a".repeat(7);
    const long = "a".repeat(73);
    expect(registerSchema.safeParse({ ...valid, password: short, confirmPassword: short }).success).toBe(false);
    expect(registerSchema.safeParse({ ...valid, password: long, confirmPassword: long }).success).toBe(false);
  });

  it("requires a non-blank name", () => {
    expect(registerSchema.safeParse({ ...valid, name: "   " }).success).toBe(false);
  });
});

describe("resetPasswordSchema", () => {
  it("requires a token", () => {
    const result = resetPasswordSchema.safeParse({
      token: "",
      password: "password123",
      confirmPassword: "password123",
    });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(["token"]);
  });
});
