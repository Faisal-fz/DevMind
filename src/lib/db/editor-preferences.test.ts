import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  userFindUnique: vi.fn(),
  userUpdateMany: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: { user: { findUnique: mocks.userFindUnique, updateMany: mocks.userUpdateMany } },
}));

import { DEFAULT_EDITOR_PREFERENCES } from "@/lib/constants/editor-preferences";
import { getEditorPreferences, updateEditorPreferences } from "./editor-preferences";

const preferences = {
  fontSize: 14,
  tabSize: 4,
  wordWrap: false,
  minimap: true,
  theme: "github-dark",
} as const;

describe("getEditorPreferences", () => {
  it("reads only the user's preferences column", async () => {
    mocks.userFindUnique.mockResolvedValue({ editorPreferences: preferences });

    await expect(getEditorPreferences("user-1")).resolves.toEqual(preferences);
    expect(mocks.userFindUnique).toHaveBeenCalledWith({
      where: { id: "user-1" },
      select: { editorPreferences: true },
    });
  });

  it("returns the defaults when nothing is stored", async () => {
    mocks.userFindUnique.mockResolvedValue({ editorPreferences: null });

    await expect(getEditorPreferences("user-1")).resolves.toEqual(DEFAULT_EDITOR_PREFERENCES);
  });

  it("fills invalid stored fields with defaults", async () => {
    mocks.userFindUnique.mockResolvedValue({ editorPreferences: { theme: "monokai", tabSize: 7 } });

    await expect(getEditorPreferences("user-1")).resolves.toEqual({
      ...DEFAULT_EDITOR_PREFERENCES,
      theme: "monokai",
    });
  });

  it("returns null when the user doesn't exist", async () => {
    mocks.userFindUnique.mockResolvedValue(null);

    await expect(getEditorPreferences("missing")).resolves.toBeNull();
  });
});

describe("updateEditorPreferences", () => {
  it("saves the preferences for the user and returns true", async () => {
    mocks.userUpdateMany.mockResolvedValue({ count: 1 });

    await expect(updateEditorPreferences("user-1", preferences)).resolves.toBe(true);
    expect(mocks.userUpdateMany).toHaveBeenCalledWith({
      where: { id: "user-1" },
      data: { editorPreferences: preferences },
    });
  });

  it("returns false when the user doesn't exist", async () => {
    mocks.userUpdateMany.mockResolvedValue({ count: 0 });

    await expect(updateEditorPreferences("missing", preferences)).resolves.toBe(false);
  });
});
