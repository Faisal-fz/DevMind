import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import OpenAI from "openai";

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  canUseAi: vi.fn(),
  checkRateLimit: vi.fn(),
  responsesCreate: vi.fn(),
}));

vi.mock("@/auth", () => ({ auth: mocks.auth }));
vi.mock("@/lib/billing/limits", () => ({ canUseAi: mocks.canUseAi }));
// OpenAI is never called for real
vi.mock("@/lib/openai", () => ({
  AI_MODEL: "test-model",
  getOpenAI: () => ({ responses: { create: mocks.responsesCreate } }),
}));
vi.mock("@/lib/rate-limit", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/rate-limit")>()),
  checkRateLimit: mocks.checkRateLimit,
}));

import { explainCode, generateAutoTags, generateDescription, optimizePrompt } from "./ai";

const valid = { title: "useAuth hook", content: "export function useAuth() {}" };

beforeEach(() => {
  vi.stubEnv("AI_ENABLED", "true");
  mocks.auth.mockResolvedValue({ user: { id: "user-1" } });
  mocks.canUseAi.mockResolvedValue({ allowed: true });
  mocks.checkRateLimit.mockResolvedValue({ success: true, remaining: 19, reset: 0 });
  mocks.responsesCreate.mockResolvedValue({ output_text: '{"tags": ["React", "hooks", "auth"]}' });
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("generateAutoTags", () => {
  it("returns cleaned tags for the title and content", async () => {
    const result = await generateAutoTags(valid);

    expect(result).toEqual({ success: true, data: { tags: ["react", "hooks", "auth"] } });
    expect(mocks.checkRateLimit).toHaveBeenCalledWith("ai", "user-1");
    const request = mocks.responsesCreate.mock.calls[0][0];
    expect(request).toMatchObject({
      model: "test-model",
      text: { format: { type: "json_object" } },
      store: false,
    });
    expect(request.input).toContain(JSON.stringify(valid));
  });

  it("sends at most 2,000 characters of content", async () => {
    await generateAutoTags({ title: "Long", content: "x".repeat(5000) });

    const { input } = mocks.responsesCreate.mock.calls[0][0];
    expect(input.match(/x{2,}/)[0]).toHaveLength(2000);
  });

  it("rejects an empty item before checking the session", async () => {
    const result = await generateAutoTags({ title: " ", content: "" });

    expect(result).toEqual({ success: false, error: "Add a title or content first" });
    expect(mocks.auth).not.toHaveBeenCalled();
  });

  it("is unavailable while AI is switched off", async () => {
    vi.stubEnv("AI_ENABLED", "false");

    const result = await generateAutoTags(valid);

    expect(result).toEqual({ success: false, error: "AI features aren't available yet." });
    expect(mocks.responsesCreate).not.toHaveBeenCalled();
  });

  it("returns the signed-out error without a session", async () => {
    mocks.auth.mockResolvedValue(null);

    const result = await generateAutoTags(valid);

    expect(result.success).toBe(false);
    expect(mocks.canUseAi).not.toHaveBeenCalled();
    expect(mocks.responsesCreate).not.toHaveBeenCalled();
  });

  it("asks free users to upgrade without using up the rate limit", async () => {
    mocks.canUseAi.mockResolvedValue({ allowed: false });

    const result = await generateAutoTags(valid);

    expect(result).toMatchObject({ success: false, upgradeRequired: true });
    expect(mocks.checkRateLimit).not.toHaveBeenCalled();
    expect(mocks.responsesCreate).not.toHaveBeenCalled();
  });

  it("stops at the rate limit", async () => {
    mocks.checkRateLimit.mockResolvedValue({ success: false, remaining: 0, reset: 0 });

    const result = await generateAutoTags(valid);

    expect(result.error).toContain("limit of 20 AI requests per hour");
    expect(mocks.responsesCreate).not.toHaveBeenCalled();
  });

  it("returns an error when the answer is empty or cut off", async () => {
    mocks.responsesCreate.mockResolvedValue({ output_text: '{"tags": ["rea' });

    const result = await generateAutoTags(valid);

    expect(result).toEqual({
      success: false,
      error: "The AI couldn't suggest tags for this item.",
    });
  });

  it("reports an AI service error without logging the user's content", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.responsesCreate.mockRejectedValue(
      new OpenAI.APIError(503, { message: valid.content }, valid.content, new Headers()),
    );

    const result = await generateAutoTags(valid);

    expect(result.error).toContain("AI service is unavailable");
    expect(JSON.stringify(log.mock.calls)).not.toContain("useAuth");
  });

  it("returns a generic error when something else fails", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.canUseAi.mockRejectedValue(new Error("db down"));

    const result = await generateAutoTags(valid);

    expect(result.success).toBe(false);
    expect(result.error).not.toContain("db down");
    expect(log).toHaveBeenCalled();
  });
});

describe("generateDescription", () => {
  const item = { type: "link", title: "React docs", url: "https://react.dev", tags: ["react"] };

  beforeEach(() => {
    mocks.responsesCreate.mockResolvedValue({
      status: "completed",
      output_text: "Official React docs.\nCovers hooks and components.",
    });
  });

  it("returns a cleaned description based on the form's values", async () => {
    const result = await generateDescription(item);

    expect(result).toEqual({
      success: true,
      data: { description: "Official React docs. Covers hooks and components." },
    });
    expect(mocks.checkRateLimit).toHaveBeenCalledWith("ai", "user-1");
    const request = mocks.responsesCreate.mock.calls[0][0];
    expect(request).toMatchObject({ model: "test-model", store: false });
    expect(request.input).toContain(JSON.stringify(item.url));
  });

  it("rejects an item with nothing to describe before checking the session", async () => {
    const result = await generateDescription({ type: "note", title: "", content: " ", tags: [] });

    expect(result).toEqual({ success: false, error: "Fill in some details first" });
    expect(mocks.auth).not.toHaveBeenCalled();
  });

  it("is unavailable while AI is switched off", async () => {
    vi.stubEnv("AI_ENABLED", "false");

    expect((await generateDescription(item)).success).toBe(false);
    expect(mocks.responsesCreate).not.toHaveBeenCalled();
  });

  it("returns the signed-out error without a session", async () => {
    mocks.auth.mockResolvedValue(null);

    expect((await generateDescription(item)).success).toBe(false);
    expect(mocks.responsesCreate).not.toHaveBeenCalled();
  });

  it("asks free users to upgrade without using up the rate limit", async () => {
    mocks.canUseAi.mockResolvedValue({ allowed: false });

    expect(await generateDescription(item)).toMatchObject({ success: false, upgradeRequired: true });
    expect(mocks.checkRateLimit).not.toHaveBeenCalled();
    expect(mocks.responsesCreate).not.toHaveBeenCalled();
  });

  it("stops at the rate limit", async () => {
    mocks.checkRateLimit.mockResolvedValue({ success: false, remaining: 0, reset: 0 });

    expect((await generateDescription(item)).error).toContain("limit of 20 AI requests per hour");
    expect(mocks.responsesCreate).not.toHaveBeenCalled();
  });

  it.each([
    ["empty", { status: "completed", output_text: "" }],
    ["cut off", { status: "incomplete", output_text: "Official React docs that" }],
  ])("returns an error when the answer is %s", async (_label, response) => {
    mocks.responsesCreate.mockResolvedValue(response);

    expect(await generateDescription(item)).toEqual({
      success: false,
      error: "The AI couldn't describe this item.",
    });
  });

  it("reports an AI service error without logging the user's content", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.responsesCreate.mockRejectedValue(
      new OpenAI.APIError(503, { message: item.title }, item.title, new Headers()),
    );

    expect((await generateDescription(item)).error).toContain("AI service is unavailable");
    expect(JSON.stringify(log.mock.calls)).not.toContain(item.title);
  });
});

describe("explainCode", () => {
  const code = { type: "command", content: "git reset --hard HEAD~1", language: "bash" };

  beforeEach(() => {
    mocks.responsesCreate.mockResolvedValue({
      status: "completed",
      output_text: "\nUndoes the last commit.\n\n### Gotchas\n\n- Changes are lost\n",
    });
  });

  it("returns the explanation with its markdown kept", async () => {
    const result = await explainCode(code);

    expect(result).toEqual({
      success: true,
      data: { explanation: "Undoes the last commit.\n\n### Gotchas\n\n- Changes are lost" },
    });
    expect(mocks.canUseAi).toHaveBeenCalledWith("user-1");
    expect(mocks.checkRateLimit).toHaveBeenCalledWith("ai", "user-1");
    const request = mocks.responsesCreate.mock.calls[0][0];
    expect(request).toMatchObject({ model: "test-model", store: false });
    expect(request.input).toContain(JSON.stringify({ ...code, isCutOff: false }));
  });

  it.each([
    ["another item type", { ...code, type: "note" }, "Only snippets and commands can be explained"],
    ["empty code", { ...code, content: " \n" }, "There's no code to explain"],
  ])("rejects %s before checking the session", async (_label, data, error) => {
    expect(await explainCode(data)).toEqual({ success: false, error });
    expect(mocks.auth).not.toHaveBeenCalled();
  });

  it("is unavailable while AI is switched off", async () => {
    vi.stubEnv("AI_ENABLED", "false");

    expect((await explainCode(code)).error).toBe("AI features aren't available yet.");
    expect(mocks.responsesCreate).not.toHaveBeenCalled();
  });

  it("returns the signed-out error without a session", async () => {
    mocks.auth.mockResolvedValue(null);

    expect((await explainCode(code)).success).toBe(false);
    expect(mocks.responsesCreate).not.toHaveBeenCalled();
  });

  it("asks free users to upgrade without using up the rate limit", async () => {
    mocks.canUseAi.mockResolvedValue({ allowed: false });

    expect(await explainCode(code)).toMatchObject({ success: false, upgradeRequired: true });
    expect(mocks.checkRateLimit).not.toHaveBeenCalled();
    expect(mocks.responsesCreate).not.toHaveBeenCalled();
  });

  it("stops at the rate limit", async () => {
    mocks.checkRateLimit.mockResolvedValue({ success: false, remaining: 0, reset: 0 });

    expect((await explainCode(code)).error).toContain("limit of 20 AI requests per hour");
    expect(mocks.responsesCreate).not.toHaveBeenCalled();
  });

  it.each([
    ["empty", { status: "completed", output_text: " " }],
    ["cut off", { status: "incomplete", output_text: "Undoes the last" }],
  ])("returns an error when the answer is %s", async (_label, response) => {
    mocks.responsesCreate.mockResolvedValue(response);

    expect(await explainCode(code)).toEqual({
      success: false,
      error: "The AI couldn't explain this code.",
    });
  });

  it("reports an AI service error without logging the user's code", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.responsesCreate.mockRejectedValue(
      new OpenAI.APIError(503, { message: code.content }, code.content, new Headers()),
    );

    expect((await explainCode(code)).error).toContain("AI service is unavailable");
    expect(JSON.stringify(log.mock.calls)).not.toContain("git reset");
  });
});

describe("optimizePrompt", () => {
  const prompt = { content: "Review {{code}}\nand tell me whats wrong" };

  beforeEach(() => {
    mocks.responsesCreate.mockResolvedValue({
      status: "completed",
      output_text: "\nReview this code:\n\n{{code}}\n\n- List each bug\n",
    });
  });

  it("returns the rewritten prompt with its formatting kept", async () => {
    const result = await optimizePrompt(prompt);

    expect(result).toEqual({
      success: true,
      data: { optimizedPrompt: "Review this code:\n\n{{code}}\n\n- List each bug" },
    });
    expect(mocks.canUseAi).toHaveBeenCalledWith("user-1");
    expect(mocks.checkRateLimit).toHaveBeenCalledWith("ai", "user-1");
    const request = mocks.responsesCreate.mock.calls[0][0];
    expect(request).toMatchObject({ model: "test-model", store: false });
    expect(request.input).toContain(prompt.content);
  });

  it.each([
    ["a blank prompt", " \n", "There's no prompt to optimize"],
    ["a prompt over the limit", "a".repeat(8001), "too long to optimize"],
  ])("rejects %s before checking the session", async (_label, content, error) => {
    const result = await optimizePrompt({ content });

    expect(result.success).toBe(false);
    expect(result.error).toContain(error);
    expect(mocks.auth).not.toHaveBeenCalled();
  });

  it("is unavailable while AI is switched off", async () => {
    vi.stubEnv("AI_ENABLED", "false");

    expect((await optimizePrompt(prompt)).error).toBe("AI features aren't available yet.");
    expect(mocks.responsesCreate).not.toHaveBeenCalled();
  });

  it("returns the signed-out error without a session", async () => {
    mocks.auth.mockResolvedValue(null);

    expect((await optimizePrompt(prompt)).success).toBe(false);
    expect(mocks.responsesCreate).not.toHaveBeenCalled();
  });

  it("asks free users to upgrade without using up the rate limit", async () => {
    mocks.canUseAi.mockResolvedValue({ allowed: false });

    expect(await optimizePrompt(prompt)).toMatchObject({ success: false, upgradeRequired: true });
    expect(mocks.checkRateLimit).not.toHaveBeenCalled();
    expect(mocks.responsesCreate).not.toHaveBeenCalled();
  });

  it("stops at the rate limit", async () => {
    mocks.checkRateLimit.mockResolvedValue({ success: false, remaining: 0, reset: 0 });

    expect((await optimizePrompt(prompt)).error).toContain("limit of 20 AI requests per hour");
    expect(mocks.responsesCreate).not.toHaveBeenCalled();
  });

  it.each([
    ["empty", { status: "completed", output_text: " " }],
    ["cut off", { status: "incomplete", output_text: "Review this code:" }],
  ])("returns an error when the answer is %s", async (_label, response) => {
    mocks.responsesCreate.mockResolvedValue(response);

    expect(await optimizePrompt(prompt)).toEqual({
      success: false,
      error: "The AI couldn't optimize this prompt.",
    });
  });

  it("reports an AI service error without logging the user's prompt", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.responsesCreate.mockRejectedValue(
      new OpenAI.APIError(503, { message: prompt.content }, prompt.content, new Headers()),
    );

    expect((await optimizePrompt(prompt)).error).toContain("AI service is unavailable");
    expect(JSON.stringify(log.mock.calls)).not.toContain("whats wrong");
  });
});
