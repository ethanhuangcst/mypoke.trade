import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { SESSION_COOKIE } from "@/lib/auth/constants";
import { hashPassword } from "@/lib/auth/password";
import { getDb } from "@/lib/db/client";
import { users } from "@/lib/db/schema";
import { POST as loginPost } from "./route";

const hasDb = Boolean(
  process.env.DATABASE_URL || process.env.DATABASE_URL_TEST,
);

describe.runIf(hasDb)("auth login (integration)", () => {
  const email = `m02-login-${Date.now()}@example.com`;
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
        displayName: "Login User",
        passwordHash: await hashPassword("password123"),
      })
      .returning();
    userId = row!.id;
  });

  afterAll(async () => {
    const db = getDb();
    await db.delete(users).where(eq(users.id, userId));
  });

  it("should_login_with_valid_credentials", async () => {
    const res = await loginPost(
      new Request("http://localhost/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password: "password123" }),
      }),
    );
    expect(res.status).toBe(200);
    const setCookie = res.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain(SESSION_COOKIE);
  });

  it("should_reject_bad_password", async () => {
    const res = await loginPost(
      new Request("http://localhost/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password: "wrong-password" }),
      }),
    );
    expect(res.status).toBe(401);
    const body = (await res.json()) as { message_key: string };
    expect(body.message_key).toBe("auth.error.invalid_credentials");
  });
});
