import { connection } from "next/server";
import { auth } from "@/auth";
import { isAiEnabled } from "@/lib/billing/access";
import { canUseAi } from "@/lib/billing/limits";

// Whether to show the AI buttons. Only a hint for the UI: every AI action checks again.
export async function getAiAccess(): Promise<boolean> {
  // auth() uses crypto before reading cookies, so opt into request-time rendering first
  await connection();
  if (!isAiEnabled()) return false;
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return false;

  try {
    return (await canUseAi(userId)).allowed;
  } catch (error) {
    // A failed check shouldn't break the page, so the buttons are just left out
    console.error("Failed to check AI access:", error);
    return false;
  }
}
