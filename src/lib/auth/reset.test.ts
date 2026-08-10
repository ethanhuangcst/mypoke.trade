import { desc, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { getDb } from "@/lib/db/client";
import { passwordResetTokens, users } from "@/lib/db/schema";
import {
  consumeResetToken,
  createResetToken,
  findUserByEmail,
  resetPassword,
} from "./reset";

const hasDb = Boolean(
  process.env.DATABASE_URL || process.env.DATABASE_URL_TEST,
);

describe.runIf(hasDb)("auth reset (integration)", () => {
  const email = `m10-reset-${Date.now()}@example.com`;
  let userId = "";

  beforeAll(async () => {
    if (process.env.DATABASE_URL_TEST && !process.env.DATABASE_URL) {
      process.env.DATABASE_URL = process.env.DATABASE_URL_TEST;
    }
    process.env.SESSION_SECRET ??=
      "dev-only-change-me-to-a-long-random-string";
    const db = getDb();
    const [row] = await db
      .insert(users)
      .values({
        email,
        displayName: "Reset User",
        passwordHash: await hashPassword("password123"),
      })
      .returning();
    userId = row!.id;
  });

  afterAll(async () => {
    const db = getDb();
    await db.delete(users).where(eq(users.id, userId));
  });

  it("should_find_user_by_email", async () => {
    expect(await findUserByEmail(email)).toBe(userId);
    expect(await findUserByEmail(`no-${email}`)).toBeNull();
  });

  it("should_create_and_consume_reset_token", async () => {
    const token = await createResetToken(userId);
    expect(token).toBeTruthy();
    expect(await consumeResetToken(token!)).toEqual({ userId });
  });

  it("should_reject_already_consumed_token", async () => {
    const token = await createResetToken(userId);
    expect(await consumeResetToken(token!)).toEqual({ userId });
    expect(await consumeResetToken(token!)).toBeNull();
  });

  it("should_reject_expired_token", async () => {
    const token = await createResetToken(userId);
    expect(token).toBeTruthy();
    const db = getDb();
    const [latest] = await db
      .select({ id: passwordResetTokens.id })
      .from(passwordResetTokens)
      .where(eq(passwordResetTokens.userId, userId))
      .orderBy(desc(passwordResetTokens.createdAt))
      .limit(1);
    await db
      .update(passwordResetTokens)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(eq(passwordResetTokens.id, latest!.id));
    expect(await consumeResetToken(token!)).toBeNull();
  });

  it("should_reset_password_for_user", async () => {
    const token = await createResetToken(userId);
    await consumeResetToken(token!);
    expect(await resetPassword(userId, "newpassword123")).toBe(true);
    const db = getDb();
    const [row] = await db
      .select({ passwordHash: users.passwordHash })
      .from(users)
      .where(eq(users.id, userId));
    expect(await verifyPassword("newpassword123", row!.passwordHash)).toBe(
      true,
    );
  });

  it("should_reject_weak_password", async () => {
    expect(await resetPassword(userId, "short")).toBe(false);
  });
});
