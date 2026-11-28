import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { BCRYPT_SALT_ROUNDS } from "@/lib/validations/auth";

let dummyHash: Promise<string> | undefined;

// Same cost as real hashes, so comparing against it takes the same time
function getDummyHash(): Promise<string> {
  dummyHash ??= bcrypt.hash(randomBytes(16).toString("hex"), BCRYPT_SALT_ROUNDS);
  return dummyHash;
}

/**
 * Checks a password against a stored hash. Runs bcrypt even when there is no hash,
 * so the response time doesn't reveal whether the account has a password.
 */
export async function verifyPassword(password: string, hash: string | null | undefined): Promise<boolean> {
  const isValid = await bcrypt.compare(password, hash ?? (await getDummyHash()));
  return Boolean(hash) && isValid;
}
