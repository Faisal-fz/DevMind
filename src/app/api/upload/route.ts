import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { errorResponse } from "@/lib/api";
import { canUploadFiles } from "@/lib/billing/limits";
import { UPGRADE_MESSAGES } from "@/lib/constants/billing";
import { GENERIC_ERROR } from "@/lib/constants/errors";
import { createUploadUrl } from "@/lib/r2";
import { checkRateLimit, rateLimitMessage, retryAfterSeconds } from "@/lib/rate-limit";
import { buildFileKey } from "@/lib/uploads";
import { uploadRequestSchema } from "@/lib/validations/items";
import type { UploadUrlResponse } from "@/types/items";

// Checks the file's type and size, then returns a short-lived presigned URL the browser
// uploads to directly, so large files don't pass through this function. createItem checks
// the stored object again before saving, because the browser could upload something else.
export async function POST(request: Request) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return errorResponse("Unauthorized", 401);

  const body: unknown = await request.json().catch(() => null);
  const parsed = uploadRequestSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse(parsed.error.issues[0]?.message ?? "Invalid upload", 400);
  }

  // Before the rate limit, so blocked requests don't use it up
  try {
    if (!(await canUploadFiles(userId)).allowed) return errorResponse(UPGRADE_MESSAGES.uploads, 403);
  } catch (error) {
    console.error("Failed to check upload access:", error);
    return errorResponse(GENERIC_ERROR, 500);
  }

  const limit = await checkRateLimit("upload", userId);
  if (!limit.success) {
    return errorResponse(rateLimitMessage(limit.reset), 429, {
      "Retry-After": String(retryAfterSeconds(limit.reset)),
    });
  }

  const { fileName, contentType } = parsed.data;
  const key = buildFileKey(userId, fileName, randomUUID());

  try {
    const uploadUrl = await createUploadUrl(key, contentType);
    return NextResponse.json<UploadUrlResponse>({
      success: true,
      data: { uploadUrl, key, contentType },
    });
  } catch (error) {
    console.error("Failed to create upload URL:", error);
    return errorResponse(GENERIC_ERROR, 500);
  }
}
