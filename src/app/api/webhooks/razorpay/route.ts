import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { errorResponse } from "@/lib/api";
import {
  handleRazorpayEvent,
  isRazorpayWebhookPayload,
  verifyWebhookSignature,
} from "@/lib/billing/webhook";
import { GENERIC_ERROR } from "@/lib/constants/errors";

const INVALID_SIGNATURE_ERROR = "Invalid signature";
const INVALID_PAYLOAD_ERROR = "Invalid payload";

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

// Razorpay subscription events. Runs on the default Node.js runtime (Cache Components doesn't allow a
// `runtime` export). Any non-2xx answer makes Razorpay retry the delivery.
export async function POST(request: Request) {
  // The signature covers the exact bytes sent, so read the body as text before parsing it
  const rawBody = await request.text();
  if (!verifyWebhookSignature(rawBody, request.headers.get("x-razorpay-signature"))) {
    return errorResponse(INVALID_SIGNATURE_ERROR, 400);
  }

  const eventId =
    request.headers.get("x-razorpay-event-id") || createHash("sha256").update(rawBody).digest("hex");

  const payload = parseJson(rawBody);
  if (!isRazorpayWebhookPayload(payload)) return errorResponse(INVALID_PAYLOAD_ERROR, 400);

  try {
    const result = await handleRazorpayEvent(eventId, payload);
    return NextResponse.json({ success: true, data: { result } });
  } catch (error) {
    console.error(`Razorpay webhook ${eventId} (${payload.event}) failed:`, error);
    return errorResponse(GENERIC_ERROR, 500);
  }
}
