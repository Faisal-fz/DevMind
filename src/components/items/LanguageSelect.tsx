"use client";

import { ChevronDown } from "lucide-react";
import { getLanguageOptions } from "@/lib/constants/languages";

interface LanguageSelectProps {
  id: string;
  "aria-invalid"?: true;
  "aria-describedby"?: string;
  // Selected language, "" for plain text
  value: string;
  onChange: (language: string) => void;
  // The item's saved language, kept in the list even if it isn't a standard option
  current?: string | null;
  disabled?: boolean;
}

const SELECT_CLASS =
  "h-8 w-full min-w-0 appearance-none rounded-lg border border-input bg-transparent py-1 pr-8 pl-2.5 text-base transition-colors outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:text-sm dark:bg-input/30 [&>option]:bg-popover";

// Native select: "Plain text" plus every language the code editor highlights
export default function LanguageSelect({ value, onChange, current, ...props }: LanguageSelectProps) {
  return (
    <div className="relative">
      <select
        {...props}
        className={SELECT_CLASS}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">Plain text</option>
        {getLanguageOptions(current).map((option) => (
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
