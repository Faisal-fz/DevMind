// What the AI buttons show: usable, Pro only (free user), or nothing (AI off, signed out or check failed)
export type AiAccess = "available" | "locked" | "unavailable";

export interface GenerateAutoTagsResult {
  success: boolean;
  data?: { tags: string[] };
  error?: string;
  // Free user: show the upgrade toast
  upgradeRequired?: boolean;
}

export interface GenerateDescriptionResult {
  success: boolean;
  data?: { description: string };
  error?: string;
  // Free user: show the upgrade toast
  upgradeRequired?: boolean;
}

export interface ExplainCodeResult {
  success: boolean;
  // Markdown
  data?: { explanation: string };
  error?: string;
  // Free user: show the upgrade toast
  upgradeRequired?: boolean;
}

export interface OptimizePromptResult {
  success: boolean;
  data?: { optimizedPrompt: string };
  error?: string;
  // Free user: show the upgrade toast
  upgradeRequired?: boolean;
}
