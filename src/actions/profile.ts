"use server";

import bcrypt from "bcryptjs";
import { signOut } from "@/auth";
import type { SubscriptionStatus } from "@/generated/prisma/client";
import { cancelSubscriptionNow } from "@/lib/billing/cancel";
import { prisma } from "@/lib/prisma";
import { getUserFileKeys } from "@/lib/db/items";
import { deleteFilesQuietly } from "@/lib/r2";
import { checkRateLimit, rateLimitMessage } from "@/lib/rate-limit";
import { getUserId } from "@/lib/session";
import { BCRYPT_SALT_ROUNDS, changePasswordSchema } from "@/lib/validations/auth";
import { getFieldErrors } from "@/lib/validations/field-errors";
import { toPasswordResetIdentifier } from "@/lib/email/token-identifiers";
import { DELETE_ACCOUNT_CONFIRMATION } from "@/lib/constants/auth";
import { GENERIC_ERROR, SIGNED_OUT_ERROR } from "@/lib/constants/errors";

type ChangePasswordField = "currentPassword" | "password" | "confirmPassword";

export interface ChangePasswordState {
  success: boolean;
  data?: { message: string };
  error?: string;
  rateLimited?: boolean;
  fieldErrors?: Partial<Record<ChangePasswordField, string>>;
}

export interface DeleteAccountResult {
  success: boolean;
  error?: string;
}

const CANCEL_BEFORE_DELETE_ERROR =
  "We couldn't cancel your subscription, so your account wasn't deleted. Please try again.";

// Subscriptions Razorpay could still charge (CREATED may be mid-checkout)
const LIVE_SUBSCRIPTION_STATUSES: ReadonlySet<SubscriptionStatus> = new Set([
  "CREATED",
  "ACTIVE",
  "PENDING",
  "HALTED",
]);

const CHANGE_PASSWORD_FIELDS: readonly ChangePasswordField[] = [
  "currentPassword",
  "password",
  "confirmPassword",
];

export async function changePassword(
  _prevState: ChangePasswordState,
  formData: FormData,
): Promise<ChangePasswordState> {
  const userId = await getUserId();
  if (!userId) return { success: false, error: SIGNED_OUT_ERROR };

  const parsed = changePasswordSchema.safeParse({
    currentPassword: formData.get("currentPassword"),
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });

  if (!parsed.success) {
    return { success: false, fieldErrors: getFieldErrors(parsed.error, CHANGE_PASSWORD_FIELDS) };
  }

  // Per user, so a stolen session can't brute-force the current password
  const limit = await checkRateLimit("changePassword", userId);
  if (!limit.success) {
    return { success: false, error: rateLimitMessage(limit.reset), rateLimited: true };
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { password: true },
    });
    if (!user?.password) {
      return { success: false, error: "This account signs in with GitHub and has no password." };
    }

    const isValid = await bcrypt.compare(parsed.data.currentPassword, user.password);
    if (!isValid) {
      return { success: false, fieldErrors: { currentPassword: "Current password is incorrect" } };
    }

    const passwordHash = await bcrypt.hash(parsed.data.password, BCRYPT_SALT_ROUNDS);
    await prisma.user.update({ where: { id: userId }, data: { password: passwordHash } });
    return { success: true, data: { message: "Password updated." } };
  } catch (error) {
    console.error("Change password failed:", error);
    return { success: false, error: GENERIC_ERROR };
  }
}

// Cancels immediately (no refund). Returns false when Razorpay fails, so the account isn't deleted.
async function cancelLiveSubscription(user: {
  razorpaySubscriptionId: string | null;
  subscriptionStatus: SubscriptionStatus;
}): Promise<boolean> {
  const subscriptionId = user.razorpaySubscriptionId;
  if (!subscriptionId || !LIVE_SUBSCRIPTION_STATUSES.has(user.subscriptionStatus)) return true;
  try {
    await cancelSubscriptionNow(subscriptionId);
    return true;
  } catch (error) {
    console.error(`Cancel subscription ${subscriptionId} before account deletion failed:`, error);
    return false;
  }
}

export async function deleteAccount(confirmation: string): Promise<DeleteAccountResult> {
  if (confirmation !== DELETE_ACCOUNT_CONFIRMATION) {
    return { success: false, error: `Type ${DELETE_ACCOUNT_CONFIRMATION} to confirm.` };
  }

  const userId = await getUserId();
  if (!userId) return { success: false, error: SIGNED_OUT_ERROR };

  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { email: true, razorpaySubscriptionId: true, subscriptionStatus: true },
    });
    // Already gone (e.g. deleted in another tab): just sign out below
    if (user) {
      // Before deleting, so the user is never left being charged for an account that no longer exists
      if (!(await cancelLiveSubscription(user))) {
        return { success: false, error: CANCEL_BEFORE_DELETE_ERROR };
      }

      const fileKeys = await getUserFileKeys(userId);
      // One transaction so a failure can't leave the account half-deleted while the UI shows an error.
      // Cascades remove items, collections, custom types and accounts; tokens are keyed by email.
      await prisma.$transaction([
        prisma.verificationToken.deleteMany({
          where: { identifier: { in: [user.email, toPasswordResetIdentifier(user.email)] } },
        }),
        prisma.user.delete({ where: { id: userId } }),
      ]);
      // After the transaction, so a failed delete never removes files of an account that still exists
      await deleteFilesQuietly(fileKeys);
    }
  } catch (error) {
    console.error("Delete account failed:", error);
    return { success: false, error: GENERIC_ERROR };
  }

  // Outside try/catch: signOut redirects by throwing
  await signOut({ redirectTo: "/sign-in?deleted=1" });
  return { success: true };
}
