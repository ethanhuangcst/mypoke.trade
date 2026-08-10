import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { createResetToken } from "@/lib/auth/reset";
import { getDb } from "@/lib/db/client";
import { users } from "@/lib/db/schema";
import { POST as confirmPost } from "./route";

const hasDb = Boolean(
  process.env.DATABASE_URL || process.env.DATABASE_URL_TEST,
);

describe.runIf(hasDb)("POST /api/auth/reset-password/confirm (integration)", () => {
  const email = `m10-conf-${Date.now()}@example.com`;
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
        displayName: "Reset Confirm",
        passwordHash: await hashPassword("password123"),
      })
      .returning();
    userId = row!.id;
  });

  afterAll(async () => {
    const db = getDb();
    await db.delete(users).where(eq(users.id, userId));
  });

  it("should_reset_password_with_valid_token", async () => {
    const token = await createResetToken(userId);
    const res = await confirmPost(
      new Request("http://localhost/api/auth/reset-password/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password: "newpassword123" }),
      }),
    );
    expect(res.status).toBe(200);
    const db = getDb();
    const [row] = await db
      .select({ passwordHash: users.passwordHash })
      .from(users)
      .where(eq(users.id, userId));
    expect(await verifyPassword("newpassword123", row!.passwordHash)).toBe(
      true,
    );
  });

  it("should_reject_invalid_token", async () => {
    const res = await confirmPost(
      new Request("http://localhost/api/auth/reset-password/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: "invalid-token", password: "newpassword123" }),
      }),
    );
    expect(res.status).toBe(400);
    const body = (await res.json()) as { message_key: string };
    expect(body.message_key).toBe("auth.resetInvalid");
  });

  it("should_reject_weak_password", async () => {
    const token = await createResetToken(userId);
    const res = await confirmPost(
      new Request("http://localhost/api/auth/reset-password/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password: "short" }),
      }),
    );
    expect(res.status).toBe(400);
  });
});
