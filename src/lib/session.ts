import { auth } from "@/auth";

// The signed-in user's id, or null when signed out
export async function getUserId(): Promise<string | null> {
  const session = await auth();
  return session?.user?.id ?? null;
}
