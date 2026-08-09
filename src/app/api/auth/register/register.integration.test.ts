import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { SESSION_COOKIE } from "@/lib/auth/constants";
import { getDb } from "@/lib/db/client";
import { sessions, users } from "@/lib/db/schema";
import { POST as registerPost } from "./route";

const hasDb = Boolean(
  process.env.DATABASE_URL || process.env.DATABASE_URL_TEST,
);

describe.runIf(hasDb)("POST /api/auth/register (integration)", () => {
  const email = `m02-reg-${Date.now()}@example.com`;

  beforeAll(() => {
    if (process.env.DATABASE_URL_TEST && !process.env.DATABASE_URL) {
      process.env.DATABASE_URL = process.env.DATABASE_URL_TEST;
    }
    process.env.SESSION_SECRET ??=
      "dev-only-change-me-to-a-long-random-string";
  });

  afterAll(async () => {
    const db = getDb();
    await db.delete(users).where(eq(users.email, email));
  });

  it("should_create_user_session_and_set_cookie", async () => {
    const request = new Request("http://localhost/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        displayName: "M02 Tester",
        email,
        password: "password123",
        experienceLevel: "novice",
      }),
    });
    const res = await registerPost(request);
    expect(res.status).toBe(201);
    const body = (await res.json()) as {
      user: { email: string; displayName: string };
    };
    expect(body.user.email).toBe(email);
    expect(body.user.displayName).toBe("M02 Tester");
    const setCookie = res.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain(SESSION_COOKIE);

    const db = getDb();
    const rows = await db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);
    expect(rows[0]).toBeTruthy();
    const sess = await db
      .select()
      .from(sessions)
      .where(eq(sessions.userId, rows[0]!.id));
    expect(sess.length).toBeGreaterThanOrEqual(1);
  });

  it("should_reject_duplicate_email", async () => {
    const request = new Request("http://localhost/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        displayName: "Dup",
        email,
        password: "password123",
      }),
    });
    const res = await registerPost(request);
    expect(res.status).toBe(409);
    const body = (await res.json()) as { message_key: string };
    expect(body.message_key).toBe("auth.error.email_taken");
  });

  it("should_reject_invalid_email_with_message_key", async () => {
    const request = new Request("http://localhost/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        displayName: "Bad",
        email: "not-email",
        password: "password123",
      }),
    });
    const res = await registerPost(request);
    expect(res.status).toBe(400);
    const body = (await res.json()) as { message_key: string };
    expect(body.message_key).toBe("auth.error.invalid_email");
  });
});
