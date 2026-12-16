import { connection } from "next/server";
import { auth } from "@/auth";
import { isAiEnabled } from "@/lib/billing/access";
import { canUseAi } from "@/lib/billing/limits";
import type { AiAccess } from "@/types/ai";

// Whether to show the AI buttons. Only a hint for the UI: every AI action checks again.
export async function getAiAccess(): Promise<AiAccess> {
  // auth() uses crypto before reading cookies, so opt into request-time rendering first
  await connection();
  if (!isAiEnabled()) return "unavailable";
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return "unavailable";

  try {
    return (await canUseAi(userId)).allowed ? "available" : "locked";
  } catch (error) {
    // A failed check shouldn't break the page, so the buttons are just left out
    console.error("Failed to check AI access:", error);
    return "unavailable";
  }
}
