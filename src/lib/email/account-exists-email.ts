import { createHash, randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { RESEND_COOLDOWN_SECONDS } from "@/lib/constants/auth";
import { APP_URL, EMAIL_FROM, getResend } from "@/lib/email/resend";
import { escapeHtml } from "@/lib/email/escape-html";
import { toAccountExistsIdentifier } from "@/lib/email/token-identifiers";

interface AccountExistsEmailContent {
  subject: string;
  html: string;
  text: string;
}

/**
 * Claims the cooldown slot for this email. Returns false if a notice was sent within the
 * cooldown. The row's token is random and never sent, so it can't be used as a link.
 */
async function claimCooldown(email: string): Promise<boolean> {
  const identifier = toAccountExistsIdentifier(email);
  const recent = await prisma.verificationToken.findFirst({
    where: { identifier, expires: { gt: new Date() } },
    select: { expires: true },
  });
  if (recent) return false;

  await prisma.$transaction([
    prisma.verificationToken.deleteMany({ where: { identifier } }),
    prisma.verificationToken.create({
      data: {
        identifier,
        token: createHash("sha256").update(randomBytes(32)).digest("hex"),
        expires: new Date(Date.now() + RESEND_COOLDOWN_SECONDS * 1000),
      },
    }),
  ]);
  return true;
}

function buildAccountExistsEmail(name: string | null): AccountExistsEmailContent {
  const greeting = name ? `Hi ${escapeHtml(name)},` : "Hi,";
  const plainGreeting = name ? `Hi ${name},` : "Hi,";
  const signInUrl = `${APP_URL}/sign-in`;
  const resetUrl = `${APP_URL}/forgot-password`;

  // Email clients need inline styles
  const html = `
<div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;max-width:480px;margin:0 auto;padding:24px;color:#111">
  <h1 style="font-size:20px;margin:0 0 16px">You already have an account</h1>
  <p style="margin:0 0 16px">${greeting}</p>
  <p style="margin:0 0 24px">Someone tried to create a DevMind account with this email address, but you already have one. Sign in instead. If you signed up with GitHub, use "Sign in with GitHub".</p>
  <p style="margin:0 0 24px">
    <a href="${signInUrl}" style="display:inline-block;background:#111;color:#fff;text-decoration:none;padding:10px 18px;border-radius:8px;font-weight:600">Sign in</a>
  </p>
  <p style="margin:0 0 24px;font-size:13px;color:#555">Forgot your password? <a href="${resetUrl}" style="color:#2563eb">Reset it here</a>.</p>
  <p style="margin:0;font-size:13px;color:#555">If this wasn't you, you can ignore this email. Your account hasn't changed.</p>
</div>`;

  const text = `${plainGreeting}

Someone tried to create a DevMind account with this email address, but you already have one. Sign in instead. If you signed up with GitHub, use "Sign in with GitHub".

Sign in: ${signInUrl}
Forgot your password? ${resetUrl}

If this wasn't you, you can ignore this email. Your account hasn't changed.`;

  return { subject: "You already have a DevMind account", html, text };
}

/** Emails the owner of an existing account that someone tried to register with it. */
export async function sendAccountExistsEmail(email: string, name: string | null): Promise<boolean> {
  if (!(await claimCooldown(email))) return false;

  const { error } = await getResend().emails.send({
    from: EMAIL_FROM,
    to: email,
    ...buildAccountExistsEmail(name),
  });

  if (error) {
    console.error("Failed to send account exists email:", error.message);
    return false;
  }
  return true;
}
