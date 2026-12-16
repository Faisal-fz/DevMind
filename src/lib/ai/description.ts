import { ITEM_LIMITS } from "@/lib/validations/items";

// Turns the model's answer into one clean paragraph; empty when there's nothing to use
export function cleanDescription(text: string): string {
  return text
    .replace(/\s+/g, " ")
    .trim()
    // Only quotes around the whole answer, so a quoted word at either end stays intact
    .replace(/^"([^"]*)"$/, "$1")
    .trim()
    .slice(0, ITEM_LIMITS.description);
}
