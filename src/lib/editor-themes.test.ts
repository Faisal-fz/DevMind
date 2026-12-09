import { describe, expect, it } from "vitest";
import { EDITOR_THEMES } from "@/lib/constants/editor-preferences";
import { EDITOR_THEME_BACKGROUND_CLASSES, getMonacoThemeName, getMonacoThemes } from "./editor-themes";

describe("getMonacoThemeName", () => {
  it("prefixes the theme so it never clashes with Monaco's built-in names", () => {
    expect(getMonacoThemeName("vs-dark")).toBe("devmind-vs-dark");
    expect(getMonacoThemeName("monokai")).toBe("devmind-monokai");
  });
});

describe("getMonacoThemes", () => {
  it("defines one Monaco theme per editor theme", () => {
    const names = getMonacoThemes().map(([name]) => name);
    expect(names).toEqual(EDITOR_THEMES.map(getMonacoThemeName));
  });

  it("gives monokai and github-dark their own backgrounds", () => {
    const themes = Object.fromEntries(getMonacoThemes());
    expect(themes["devmind-monokai"].colors["editor.background"]).toBe("#272822");
    expect(themes["devmind-github-dark"].colors["editor.background"]).toBe("#0d1117");
  });

  it("applies the app background to vs-dark only", () => {
    const themes = Object.fromEntries(getMonacoThemes("#141414"));
    expect(themes["devmind-vs-dark"].colors["editor.background"]).toBe("#141414");
    expect(themes["devmind-vs-dark"].colors["editorGutter.background"]).toBe("#141414");
    expect(themes["devmind-monokai"].colors["editor.background"]).toBe("#272822");
  });

  it("leaves vs-dark on Monaco's own background without an app background", () => {
    const themes = Object.fromEntries(getMonacoThemes());
    expect(themes["devmind-vs-dark"].colors["editor.background"]).toBeUndefined();
  });
});

describe("EDITOR_THEME_BACKGROUND_CLASSES", () => {
  it("has a wrapper background for every theme", () => {
    for (const theme of EDITOR_THEMES) {
      expect(EDITOR_THEME_BACKGROUND_CLASSES[theme]).toMatch(/^bg-/);
    }
  });
});
