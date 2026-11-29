import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { getItemDetail } from "@/lib/db/items";
import type { ItemDetailResponse } from "@/types/items";

function errorResponse(error: string, status: number) {
  return NextResponse.json<ItemDetailResponse>({ success: false, error }, { status });
}

export async function GET(_request: Request, { params }: RouteContext<"/api/items/[id]">) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return errorResponse("Unauthorized", 401);

  const { id } = await params;

  try {
    const item = await getItemDetail(userId, id);
    if (!item) return errorResponse("Item not found", 404);

    return NextResponse.json({ success: true, data: item });
  } catch (error) {
    console.error("Failed to load item:", error);
    return errorResponse("Something went wrong. Please try again.", 500);
  }
}
