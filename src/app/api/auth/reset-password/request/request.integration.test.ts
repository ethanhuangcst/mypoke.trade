import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { hashPassword } from "@/lib/auth/password";
import { getDb } from "@/lib/db/client";
import { passwordResetTokens, users } from "@/lib/db/schema";
import { POST as requestPost } from "./route";

// Never send real email in tests.
vi.mock("@/lib/email/client", () => ({
  sendEmail: vi.fn(async () => true),
}));

const hasDb = Boolean(
  process.env.DATABASE_URL || process.env.DATABASE_URL_TEST,
);

describe.runIf(hasDb)("POST /api/auth/reset-password/request (integration)", () => {
  const email = `m10-req-${Date.now()}@example.com`;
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
        displayName: "Reset Request",
        passwordHash: await hashPassword("password123"),
      })
      .returning();
    userId = row!.id;
  });

  afterAll(async () => {
    const db = getDb();
    await db.delete(users).where(eq(users.id, userId));
  });

  it("should_return_200_for_registered_email", async () => {
    const res = await requestPost(
      new Request("http://localhost/api/auth/reset-password/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      }),
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as { message_key: string };
    expect(body.message_key).toBe("auth.resetRequested");
  });

  it("should_return_200_for_unknown_email_without_revealing_existence", async () => {
    const res = await requestPost(
      new Request("http://localhost/api/auth/reset-password/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: `no-${email}` }),
      }),
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as { message_key: string };
    expect(body.message_key).toBe("auth.resetRequested");
  });

  it("should_create_a_reset_token_row_for_registered_email", async () => {
    await requestPost(
      new Request("http://localhost/api/auth/reset-password/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      }),
    );
    const db = getDb();
    const rows = await db
      .select()
      .from(passwordResetTokens)
      .where(eq(passwordResetTokens.userId, userId));
    expect(rows.length).toBeGreaterThanOrEqual(1);
  });

  it("should_reject_invalid_email_with_400", async () => {
    const res = await requestPost(
      new Request("http://localhost/api/auth/reset-password/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "not-an-email" }),
      }),
    );
    expect(res.status).toBe(400);
  });
});
