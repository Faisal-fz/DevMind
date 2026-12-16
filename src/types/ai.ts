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
