// Password reset tokens share the VerificationToken table with email verification tokens
// (keyed by the plain email); the prefix keeps them apart
export const PASSWORD_RESET_IDENTIFIER_PREFIX = "password-reset:";

export function toPasswordResetIdentifier(email: string): string {
  return `${PASSWORD_RESET_IDENTIFIER_PREFIX}${email}`;
}

// Records when an "account already exists" email was last sent, for its cooldown only
export const ACCOUNT_EXISTS_IDENTIFIER_PREFIX = "account-exists:";

export function toAccountExistsIdentifier(email: string): string {
  return `${ACCOUNT_EXISTS_IDENTIFIER_PREFIX}${email}`;
}
