import { NextResponse, after } from "next/server";
import bcrypt from "bcryptjs";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { sendVerificationEmail } from "@/lib/email/verification-email";
import { sendAccountExistsEmail } from "@/lib/email/account-exists-email";
import { isInResendCooldown } from "@/lib/email/verification-token";
import { isEmailVerificationEnabled } from "@/lib/email/verification-config";
import { BCRYPT_SALT_ROUNDS, registerSchema } from "@/lib/validations/auth";
import {
  checkRateLimit,
  getClientIp,
  rateLimitMessage,
  retryAfterSeconds,
} from "@/lib/rate-limit";

interface RegisterResponse {
  success: boolean;
  data?: { email: string; verificationRequired: boolean };
  error?: string;
}

interface ExistingUser {
  email: string;
  name: string | null;
  password: string | null;
  emailVerified: Date | null;
}

const USER_EXISTS_ERROR = "A user with this email already exists";

function errorResponse(error: string, status: number) {
  return NextResponse.json<RegisterResponse>({ success: false, error }, { status });
}

function rateLimitedResponse(reset: number) {
  return NextResponse.json<RegisterResponse>(
    { success: false, error: rateLimitMessage(reset) },
    { status: 429, headers: { "Retry-After": String(retryAfterSeconds(reset)) } },
  );
}

function registeredResponse(email: string, verificationRequired: boolean) {
  return NextResponse.json<RegisterResponse>(
    { success: true, data: { email, verificationRequired } },
    { status: 201 },
  );
}

// Tells the real owner by email instead of telling whoever submitted the form
async function notifyExistingAccount(user: ExistingUser): Promise<void> {
  if (user.password && !user.emailVerified) {
    if (!(await isInResendCooldown(user.email))) await sendVerificationEmail(user.email, user.name);
    return;
  }
  await sendAccountExistsEmail(user.email, user.name);
}

// Emails go out after the response, so timing doesn't reveal whether the account exists
function sendInBackground(task: () => Promise<unknown>) {
  after(() => task().catch((error: unknown) => console.error("Registration email failed:", error)));
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("Invalid JSON body", 400);
  }

  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse(parsed.error.issues[0]?.message ?? "Invalid input", 400);
  }

  const limit = await checkRateLimit("register", getClientIp(request.headers));
  if (!limit.success) return rateLimitedResponse(limit.reset);

  const { name, email, password } = parsed.data;
  const verificationRequired = isEmailVerificationEnabled();

  try {
    // Hashed before the lookup so new and existing emails take the same time
    const hashedPassword = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);
    const existing = await prisma.user.findUnique({
      where: { email },
      select: { email: true, name: true, password: true, emailVerified: true },
    });

    if (existing) {
      // Without verification there's no private way to tell the owner, so say it directly
      if (!verificationRequired) return errorResponse(USER_EXISTS_ERROR, 409);
      sendInBackground(() => notifyExistingAccount(existing));
      return registeredResponse(email, true);
    }

    const user = await prisma.user.create({
      // With verification off, mark the account verified so turning it back on won't lock it out
      data: {
        name,
        email,
        password: hashedPassword,
        emailVerified: verificationRequired ? null : new Date(),
      },
      select: { email: true, name: true },
    });

    if (verificationRequired) sendInBackground(() => sendVerificationEmail(user.email, user.name));
    return registeredResponse(user.email, verificationRequired);
  } catch (error) {
    // Another request created this email between the lookup and the create
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return verificationRequired
        ? registeredResponse(email, true)
        : errorResponse(USER_EXISTS_ERROR, 409);
    }
    console.error("Registration failed:", error);
    return errorResponse("Something went wrong. Please try again.", 500);
  }
}
