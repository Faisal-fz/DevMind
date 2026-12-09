import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  getEditorPreferencesQuery: vi.fn(),
  updateEditorPreferencesQuery: vi.fn(),
}));

vi.mock("@/auth", () => ({ auth: mocks.auth }));
vi.mock("@/lib/db/editor-preferences", () => ({
  getEditorPreferences: mocks.getEditorPreferencesQuery,
  updateEditorPreferences: mocks.updateEditorPreferencesQuery,
}));

import { getEditorPreferences, updateEditorPreferences } from "./editor-preferences";

const SIGNED_OUT = "Your session has expired. Please sign in again.";
const GENERIC = "Something went wrong. Please try again.";

const preferences = {
  fontSize: 16,
  tabSize: 4,
  wordWrap: false,
  minimap: true,
  theme: "monokai",
} as const;

beforeEach(() => {
  mocks.auth.mockResolvedValue({ user: { id: "user-1" } });
});

describe("getEditorPreferences", () => {
  it("returns an error when signed out", async () => {
    mocks.auth.mockResolvedValue(null);

    await expect(getEditorPreferences()).resolves.toEqual({ success: false, error: SIGNED_OUT });
    expect(mocks.getEditorPreferencesQuery).not.toHaveBeenCalled();
  });

  it("returns the session user's preferences", async () => {
    mocks.getEditorPreferencesQuery.mockResolvedValue(preferences);

    await expect(getEditorPreferences()).resolves.toEqual({ success: true, data: preferences });
    expect(mocks.getEditorPreferencesQuery).toHaveBeenCalledWith("user-1");
  });

  it("returns the signed-out error when the user no longer exists", async () => {
    mocks.getEditorPreferencesQuery.mockResolvedValue(null);

    await expect(getEditorPreferences()).resolves.toEqual({ success: false, error: SIGNED_OUT });
  });

  it("returns a generic error when the database fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.getEditorPreferencesQuery.mockRejectedValue(new Error("db down"));

    await expect(getEditorPreferences()).resolves.toEqual({ success: false, error: GENERIC });
  });
});

describe("updateEditorPreferences", () => {
  it.each([
    ["an unknown theme", { ...preferences, theme: "solarized" }],
    ["a font size not in the list", { ...preferences, fontSize: 11 }],
    ["a partial object", { theme: "monokai" }],
    ["a non-object", "monokai"],
  ])("rejects %s before checking the session", async (_name, input) => {
    await expect(updateEditorPreferences(input)).resolves.toEqual({
      success: false,
      error: "Those editor settings aren't valid.",
    });
    expect(mocks.auth).not.toHaveBeenCalled();
    expect(mocks.updateEditorPreferencesQuery).not.toHaveBeenCalled();
  });

  it("returns an error when signed out", async () => {
    mocks.auth.mockResolvedValue(null);

    await expect(updateEditorPreferences(preferences)).resolves.toEqual({
      success: false,
      error: SIGNED_OUT,
    });
    expect(mocks.updateEditorPreferencesQuery).not.toHaveBeenCalled();
  });

  it("saves the validated preferences for the session user", async () => {
    mocks.updateEditorPreferencesQuery.mockResolvedValue(true);

    await expect(updateEditorPreferences({ ...preferences, extra: "x" })).resolves.toEqual({
      success: true,
      data: preferences,
    });
    expect(mocks.updateEditorPreferencesQuery).toHaveBeenCalledWith("user-1", preferences);
  });

  it("returns the signed-out error when the user no longer exists", async () => {
    mocks.updateEditorPreferencesQuery.mockResolvedValue(false);

    await expect(updateEditorPreferences(preferences)).resolves.toEqual({
      success: false,
      error: SIGNED_OUT,
    });
  });

  it("returns a generic error when the database fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.updateEditorPreferencesQuery.mockRejectedValue(new Error("db down"));

    await expect(updateEditorPreferences(preferences)).resolves.toEqual({
      success: false,
      error: GENERIC,
    });
  });
});
