// Longest content preview kept per item in the command palette's search data
export const SEARCH_PREVIEW_LENGTH = 120;

// A one-line preview of an item's content: whitespace collapsed, cut at maxLength with an ellipsis
export function toSearchPreview(
  text: string | null,
  maxLength: number = SEARCH_PREVIEW_LENGTH,
): string | null {
  if (!text) return null;
  const collapsed = text.replace(/\s+/g, " ").trim();
  if (!collapsed) return null;
  if (collapsed.length <= maxLength) return collapsed;
  return `${collapsed.slice(0, maxLength - 1).trimEnd()}…`;
}
