export interface GenerateAutoTagsResult {
  success: boolean;
  data?: { tags: string[] };
  error?: string;
  // Free user: show the upgrade toast
  upgradeRequired?: boolean;
}
