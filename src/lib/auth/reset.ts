import { createHash, randomBytes } from "crypto";
import { and, eq, gt, isNull } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { passwordResetTokens, users } from "@/lib/db/schema";
import { hashPassword, isPasswordStrongEnough } from "./password";

export const RESET_TOKEN_TTL_MS = 30 * 60 * 1000; // 30 minutes

function hashResetToken(token: string): string {
  const pepper = process.env.SESSION_SECRET ?? "";
  return createHash("sha256").update(`${pepper}:reset:${token}`).digest("hex");
}

function generateResetToken(): string {
  return randomBytes(32).toString("hex");
}

export async function findUserByEmail(email: string): Promise<string | null> {
  const db = getDb();
  const rows = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, email.toLowerCase()))
    .limit(1);
  return rows[0]?.id ?? null;
}

/**
 * Create a password reset token for the user. Returns the raw token (to embed
 * in the email link) or null if the user does not exist.
 */
export async function createResetToken(
  userId: string,
): Promise<string | null> {
  const db = getDb();
  const token = generateResetToken();
  const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS);
  try {
    await db.insert(passwordResetTokens).values({
      userId,
      tokenHash: hashResetToken(token),
      expiresAt,
    });
  } catch (err) {
    console.error("[auth] create reset token failed", err);
    return null;
  }
  return token;
}

export type ConsumedResetToken = { userId: string } | null;

/**
 * Validate and consume a reset token. Returns the userId on success, or null
 * if the token is invalid, expired, or already consumed.
 */
export async function consumeResetToken(
  token: string,
): Promise<ConsumedResetToken> {
  const db = getDb();
  const tokenHash = hashResetToken(token);
  const now = new Date();
  const rows = await db
    .select({
      id: passwordResetTokens.id,
      userId: passwordResetTokens.userId,
    })
    .from(passwordResetTokens)
    .where(
      and(
        eq(passwordResetTokens.tokenHash, tokenHash),
        gt(passwordResetTokens.expiresAt, now),
        isNull(passwordResetTokens.consumedAt),
      ),
    )
    .limit(1);
  const row = rows[0];
  if (!row) return null;
  await db
    .update(passwordResetTokens)
    .set({ consumedAt: now })
    .where(eq(passwordResetTokens.id, row.id));
  return { userId: row.userId };
}

/**
 * Set a new password for a user. Validates strength before hashing.
 */
export async function resetPassword(
  userId: string,
  newPassword: string,
): Promise<boolean> {
  if (!isPasswordStrongEnough(newPassword)) return false;
  const db = getDb();
  await db
    .update(users)
    .set({ passwordHash: await hashPassword(newPassword) })
    .where(eq(users.id, userId));
  return true;
}
