"use client";

import NativeSelect from "@/components/shared/NativeSelect";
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

// Native select: "Plain text" plus every language the code editor highlights
export default function LanguageSelect({ current, ...props }: LanguageSelectProps) {
  return (
    <NativeSelect {...props}>
      <option value="">Plain text</option>
      {getLanguageOptions(current).map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </NativeSelect>
  );
}
