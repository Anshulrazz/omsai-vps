import "server-only";
import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";

const BCRYPT_ROUNDS = 12;

export function hashPassword(password: string) {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

export function verifyPassword(password: string, hash: string) {
  return bcrypt.compare(password, hash);
}

/** Generates a URL-safe random token and its SHA-256 hash (only the hash is stored). */
export function createToken() {
  const token = randomBytes(32).toString("base64url");
  return { token, hash: hashToken(token) };
}

export function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

/** A constant-time-ish dummy compare to reduce user-enumeration timing differences. */
const DUMMY_HASH = "$2b$12$C6UzMDM.H6dfI/f/IKcEeO3d5pYz8ZQyQe8m5JY2r0lI7X2q1n7xW";
export async function dummyVerify() {
  await bcrypt.compare("not-the-password", DUMMY_HASH).catch(() => false);
}
