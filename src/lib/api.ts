import { NextResponse } from "next/server";

export interface ApiErrorBody {
  success: false;
  error: string;
}

// The { success: false, error } JSON body every API route returns on failure
export function errorResponse(
  error: string,
  status: number,
  headers?: HeadersInit,
): NextResponse<ApiErrorBody> {
  return NextResponse.json({ success: false, error }, { status, headers });
}
