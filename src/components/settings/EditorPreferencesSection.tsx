"use client";

import { useId, type ReactNode } from "react";
import { ChevronDown, RotateCw } from "lucide-react";
import ProfileSection from "@/components/profile/ProfileSection";
import { Button } from "@/components/ui/button";
import { useEditorPreferences } from "@/components/shared/EditorPreferencesContext";
import { Switch } from "@/components/ui/switch";
import {
  EDITOR_FONT_SIZES,
  EDITOR_TAB_SIZES,
  EDITOR_THEMES,
  EDITOR_THEME_LABELS,
  type EditorFontSize,
  type EditorTabSize,
  type EditorTheme,
} from "@/lib/constants/editor-preferences";

const SELECT_CLASS =
  "h-8 w-full min-w-0 appearance-none rounded-lg border border-input bg-transparent py-1 pr-8 pl-2.5 text-base transition-colors outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 md:text-sm dark:bg-input/30 [&>option]:bg-popover";

interface SettingRowProps {
  labelId: string;
  descriptionId: string;
  // Set for controls with a native id (selects); switches use aria-labelledby instead
  htmlFor?: string;
  label: string;
  description: string;
  children: ReactNode;
}

function SettingRow({ labelId, descriptionId, htmlFor, label, description, children }: SettingRowProps) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        {/* A <label> only when there's a native control to point at; switches name themselves via aria-labelledby */}
        {htmlFor ? (
          <label id={labelId} htmlFor={htmlFor} className="text-sm font-medium">
            {label}
          </label>
        ) : (
          <p id={labelId} className="text-sm font-medium">
            {label}
          </p>
        )}
        <p id={descriptionId} className="text-sm text-muted-foreground">
          {description}
        </p>
      </div>
      <div className="shrink-0 sm:w-44">{children}</div>
    </div>
  );
}

interface SettingSelectProps {
  id: string;
  descriptionId: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
  disabled: boolean;
}

function SettingSelect({ id, descriptionId, value, options, onChange, disabled }: SettingSelectProps) {
  return (
    <div className="relative">
      <select
        id={id}
        aria-describedby={descriptionId}
        className={SELECT_CLASS}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <ChevronDown
        className="pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden
      />
    </div>
  );
}

const FONT_SIZE_OPTIONS = EDITOR_FONT_SIZES.map((size) => ({ value: String(size), label: `${size}px` }));
const TAB_SIZE_OPTIONS = EDITOR_TAB_SIZES.map((size) => ({ value: String(size), label: `${size} spaces` }));
const THEME_OPTIONS = EDITOR_THEMES.map((theme) => ({ value: theme, label: EDITOR_THEME_LABELS[theme] }));

// Every change saves right away (no save button); the provider shows the toast
export default function EditorPreferencesSection() {
  const { preferences, loaded, error, updatePreference, retry } = useEditorPreferences();
  const id = useId();
  const ids = (name: string) => ({
    control: `${id}-${name}`,
    label: `${id}-${name}-label`,
    description: `${id}-${name}-description`,
  });
  const fontSize = ids("font-size");
  const tabSize = ids("tab-size");
  const theme = ids("theme");
  const wordWrap = ids("word-wrap");
  const minimap = ids("minimap");
  // Disabled until the saved preferences load, so a change can't be based on the defaults
  const disabled = !loaded;

  return (
    <ProfileSection title="Editor Preferences" description="Customize the code editor. Changes save automatically.">
      <div className="space-y-6" aria-busy={(disabled && !error) || undefined}>
        {error && (
          <div
            role="alert"
            className="flex flex-col gap-3 rounded-lg border border-destructive/30 p-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <p className="text-sm text-destructive">{error}</p>
            <Button type="button" variant="outline" size="sm" onClick={retry}>
              <RotateCw />
              Retry
            </Button>
          </div>
        )}
        <SettingRow
          labelId={fontSize.label}
          descriptionId={fontSize.description}
          htmlFor={fontSize.control}
          label="Font size"
          description="Text size in the code editor."
        >
          <SettingSelect
            id={fontSize.control}
            descriptionId={fontSize.description}
            value={String(preferences.fontSize)}
            options={FONT_SIZE_OPTIONS}
            onChange={(value) => updatePreference("fontSize", Number(value) as EditorFontSize)}
            disabled={disabled}
          />
        </SettingRow>
        <SettingRow
          labelId={tabSize.label}
          descriptionId={tabSize.description}
          htmlFor={tabSize.control}
          label="Tab size"
          description="Spaces inserted for each indent level."
        >
          <SettingSelect
            id={tabSize.control}
            descriptionId={tabSize.description}
            value={String(preferences.tabSize)}
            options={TAB_SIZE_OPTIONS}
            onChange={(value) => updatePreference("tabSize", Number(value) as EditorTabSize)}
            disabled={disabled}
          />
        </SettingRow>
        <SettingRow
          labelId={theme.label}
          descriptionId={theme.description}
          htmlFor={theme.control}
          label="Theme"
          description="Color theme for code."
        >
          <SettingSelect
            id={theme.control}
            descriptionId={theme.description}
            value={preferences.theme}
            options={THEME_OPTIONS}
            onChange={(value) => updatePreference("theme", value as EditorTheme)}
            disabled={disabled}
          />
        </SettingRow>
        <SettingRow
          labelId={wordWrap.label}
          descriptionId={wordWrap.description}
          label="Word wrap"
          description="Wrap long lines instead of scrolling sideways."
        >
          <div className="flex sm:justify-end">
            <Switch
              aria-labelledby={wordWrap.label}
              aria-describedby={wordWrap.description}
              checked={preferences.wordWrap}
              onCheckedChange={(checked) => updatePreference("wordWrap", checked)}
              disabled={disabled}
            />
          </div>
        </SettingRow>
        <SettingRow
          labelId={minimap.label}
          descriptionId={minimap.description}
          label="Minimap"
          description="Show a code overview at the editor's right edge."
        >
          <div className="flex sm:justify-end">
            <Switch
              aria-labelledby={minimap.label}
              aria-describedby={minimap.description}
              checked={preferences.minimap}
              onCheckedChange={(checked) => updatePreference("minimap", checked)}
              disabled={disabled}
            />
          </div>
        </SettingRow>
      </div>
    </ProfileSection>
  );
}
