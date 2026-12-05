import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { getItemFile } from "@/lib/db/items";
import { getFile } from "@/lib/r2";
import { buildContentDisposition } from "@/lib/uploads";

function errorResponse(error: string, status: number) {
  return NextResponse.json({ success: false, error }, { status });
}

// Streams one of the user's files from R2, so the bucket needs no public access or CORS for reads.
// Images are shown inline unless ?download=1; every other file is always downloaded.
export async function GET(request: Request, { params }: RouteContext<"/api/files/[id]">) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return errorResponse("Unauthorized", 401);

  const { id } = await params;
  const wantsDownload = new URL(request.url).searchParams.get("download") === "1";

  try {
    const itemFile = await getItemFile(userId, id);
    if (!itemFile) return errorResponse("File not found", 404);

    const stored = await getFile(itemFile.key);
    if (!stored) return errorResponse("File not found", 404);

    const inline = itemFile.typeName === "image" && !wantsDownload;
    return new Response(stored.body, {
      headers: {
        "Content-Type": stored.contentType,
        "Content-Length": String(stored.size),
        "Content-Disposition": buildContentDisposition(
          inline ? "inline" : "attachment",
          itemFile.fileName,
        ),
        "Cache-Control": "private, max-age=3600",
        "X-Content-Type-Options": "nosniff",
        // An SVG opened directly can't run scripts or load anything
        "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
      },
    });
  } catch (error) {
    console.error("Failed to load file:", error);
    return errorResponse("Something went wrong. Please try again.", 500);
  }
}
