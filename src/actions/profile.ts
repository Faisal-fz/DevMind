"use server";

import bcrypt from "bcryptjs";
import { auth, signOut } from "@/auth";
import { prisma } from "@/lib/prisma";
import { getUserFileKeys } from "@/lib/db/items";
import { deleteFilesQuietly } from "@/lib/r2";
import { checkRateLimit, rateLimitMessage } from "@/lib/rate-limit";
import { BCRYPT_SALT_ROUNDS, changePasswordSchema } from "@/lib/validations/auth";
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


function isChangePasswordField(field: PropertyKey | undefined): field is ChangePasswordField {
  return field === "currentPassword" || field === "password" || field === "confirmPassword";
}

export async function changePassword(
  _prevState: ChangePasswordState,
  formData: FormData,
): Promise<ChangePasswordState> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return { success: false, error: SIGNED_OUT_ERROR };

  const parsed = changePasswordSchema.safeParse({
    currentPassword: formData.get("currentPassword"),
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });

  if (!parsed.success) {
    const fieldErrors: ChangePasswordState["fieldErrors"] = {};
    for (const issue of parsed.error.issues) {
      const field = issue.path[0];
      if (isChangePasswordField(field) && !fieldErrors[field]) fieldErrors[field] = issue.message;
    }
    return { success: false, fieldErrors };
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

export async function deleteAccount(confirmation: string): Promise<DeleteAccountResult> {
  if (confirmation !== DELETE_ACCOUNT_CONFIRMATION) {
    return { success: false, error: `Type ${DELETE_ACCOUNT_CONFIRMATION} to confirm.` };
  }

  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return { success: false, error: SIGNED_OUT_ERROR };

  try {
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true } });
    // Already gone (e.g. deleted in another tab): just sign out below
    if (user) {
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
