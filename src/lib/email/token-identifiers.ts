// Password reset tokens share the VerificationToken table with email verification tokens
// (keyed by the plain email); the prefix keeps them apart
export const PASSWORD_RESET_IDENTIFIER_PREFIX = "password-reset:";

export function toPasswordResetIdentifier(email: string): string {
  return `${PASSWORD_RESET_IDENTIFIER_PREFIX}${email}`;
}
