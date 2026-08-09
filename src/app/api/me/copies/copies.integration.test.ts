import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { SESSION_COOKIE } from "@/lib/auth/constants";
import { hashPassword } from "@/lib/auth/password";
import { createSession } from "@/lib/auth/session";
import { getDb } from "@/lib/db/client";
import { users } from "@/lib/db/schema";
import { POST } from "./route";

const hasDb = Boolean(
  process.env.DATABASE_URL || process.env.DATABASE_URL_TEST,
);

let sessionToken = "";

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      name === SESSION_COOKIE && sessionToken
        ? { value: sessionToken }
        : undefined,
  }),
}));

describe.runIf(hasDb)("POST /api/me/copies (integration)", () => {
  const email = `m03-api-${Date.now()}@example.com`;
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
        displayName: "M03 API",
        passwordHash: await hashPassword("password123"),
      })
      .returning();
    userId = row!.id;
    const session = await createSession(userId);
    sessionToken = session.token;
  });

  afterAll(async () => {
    const db = getDb();
    await db.delete(users).where(eq(users.id, userId));
    sessionToken = "";
  });

  it("should_create_owned_copy_when_authenticated", async () => {
    const res = await POST(
      new Request("http://localhost/api/me/copies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tcgdexCardId: "base1-4",
          status: "owned",
          conditionCode: "NM",
        }),
      }),
    );
    expect(res.status).toBe(201);
    const body = (await res.json()) as {
      copy: { conditionCode: string; status: string };
    };
    expect(body.copy.status).toBe("owned");
    expect(body.copy.conditionCode).toBe("NM");
  });

  it("should_reject_invalid_condition", async () => {
    const res = await POST(
      new Request("http://localhost/api/me/copies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tcgdexCardId: "base1-4",
          status: "owned",
          conditionCode: "near_mint",
        }),
      }),
    );
    expect(res.status).toBe(400);
  });

  it("should_reject_unauthenticated", async () => {
    const prev = sessionToken;
    sessionToken = "";
    const res = await POST(
      new Request("http://localhost/api/me/copies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tcgdexCardId: "base1-4",
          status: "owned",
          conditionCode: "NM",
        }),
      }),
    );
    expect(res.status).toBe(401);
    sessionToken = prev;
  });

  it("should_create_wanted_and_reject_duplicate", async () => {
    const first = await POST(
      new Request("http://localhost/api/me/copies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tcgdexCardId: "base1-25",
          status: "wanted",
        }),
      }),
    );
    expect(first.status).toBe(201);
    const body = (await first.json()) as { copy: { status: string } };
    expect(body.copy.status).toBe("wanted");

    const dup = await POST(
      new Request("http://localhost/api/me/copies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tcgdexCardId: "base1-25",
          status: "wanted",
        }),
      }),
    );
    expect(dup.status).toBe(409);
    const err = (await dup.json()) as { message_key: string };
    expect(err.message_key).toBe("want.error.alreadyExists");
  });
});
