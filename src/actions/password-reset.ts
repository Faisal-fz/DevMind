"use server";

import bcrypt from "bcryptjs";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { prisma } from "@/lib/prisma";
import { GENERIC_ERROR } from "@/lib/constants/errors";
import { checkRateLimit, getClientIp, rateLimitMessage } from "@/lib/rate-limit";
import { BCRYPT_SALT_ROUNDS, emailSchema, resetPasswordSchema } from "@/lib/validations/auth";
import { getFieldErrors } from "@/lib/validations/field-errors";
import { sendPasswordResetEmail } from "@/lib/email/password-reset-email";
import {
  isInPasswordResetCooldown,
  resetPasswordWithToken,
  type ResetTokenStatus,
} from "@/lib/email/password-reset-token";

type ResetField = "password" | "confirmPassword";

const RESET_FIELDS: readonly ResetField[] = ["password", "confirmPassword"];

export interface ForgotPasswordState {
  success: boolean;
  data?: { message: string };
  error?: string;
  email?: string;
  rateLimited?: boolean;
}

export interface ResetPasswordState {
  success: boolean;
  error?: string;
  rateLimited?: boolean;
  /** The reset link itself is invalid, expired or used, so the user needs a new one */
  tokenInvalid?: boolean;
  fieldErrors?: Partial<Record<ResetField, string>>;
}

const FORGOT_MESSAGE =
  "If an account exists for that email, we've sent a link to reset your password. It expires in 1 hour.";

// Same response whether or not the account exists, so it can't be used to look up emails
export async function requestPasswordReset(
  _prevState: ForgotPasswordState,
  formData: FormData,
): Promise<ForgotPasswordState> {
  const rawEmail = formData.get("email");
  const email = typeof rawEmail === "string" ? rawEmail : "";

  const parsed = emailSchema.safeParse(email);
  if (!parsed.success) return { success: false, error: "Enter a valid email address.", email };

  const limit = await checkRateLimit("forgotPassword", getClientIp(await headers()));
  if (!limit.success) {
    return { success: false, error: rateLimitMessage(limit.reset), email, rateLimited: true };
  }

  try {
    const user = await prisma.user.findUnique({
      where: { email: parsed.data },
      select: { email: true, name: true, password: true },
    });

    // GitHub-only accounts have no password to reset
    if (user?.password) {
      // Sent after the response, so timing doesn't reveal whether the account exists
      after(async () => {
        try {
          if (await isInPasswordResetCooldown(user.email)) return;
          await sendPasswordResetEmail(user.email, user.name);
        } catch (error) {
          console.error("Password reset email failed:", error);
        }
      });
    }
    return { success: true, data: { message: FORGOT_MESSAGE } };
  } catch (error) {
    console.error("Password reset request failed:", error);
    return { success: false, error: GENERIC_ERROR, email };
  }
}

export async function resetPassword(
  _prevState: ResetPasswordState,
  formData: FormData,
): Promise<ResetPasswordState> {
  const parsed = resetPasswordSchema.safeParse({
    token: formData.get("token"),
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });

  if (!parsed.success) {
    // A bad link can't be fixed in the form, so it comes before any field errors
    const { token } = getFieldErrors(parsed.error, ["token"]);
    if (token) return { success: false, tokenInvalid: true, error: token };
    return { success: false, fieldErrors: getFieldErrors(parsed.error, RESET_FIELDS) };
  }

  const limit = await checkRateLimit("resetPassword", getClientIp(await headers()));
  if (!limit.success) {
    return { success: false, error: rateLimitMessage(limit.reset), rateLimited: true };
  }

  let status: ResetTokenStatus;
  try {
    const passwordHash = await bcrypt.hash(parsed.data.password, BCRYPT_SALT_ROUNDS);
    status = await resetPasswordWithToken(parsed.data.token, passwordHash);
  } catch (error) {
    console.error("Password reset failed:", error);
    return { success: false, error: GENERIC_ERROR };
  }

  if (status === "expired") {
    return { success: false, tokenInvalid: true, error: "This reset link has expired." };
  }
  if (status === "invalid") {
    return {
      success: false,
      tokenInvalid: true,
      error: "This reset link is invalid or has already been used.",
    };
  }

  // Outside try/catch: redirect() works by throwing
  redirect("/sign-in?reset=1");
}
