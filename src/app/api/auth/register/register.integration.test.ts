/** @vitest-environment node */
import { File } from "node:buffer";
import { eq } from "drizzle-orm";
import sharp from "sharp";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { GET as avatarGet } from "@/app/api/auth/avatar/[userId]/route";
import { SESSION_COOKIE } from "@/lib/auth/constants";
import { getDb } from "@/lib/db/client";
import { sessions, users } from "@/lib/db/schema";
import { POST as registerPost } from "./route";

const hasDb = Boolean(
  process.env.DATABASE_URL || process.env.DATABASE_URL_TEST,
);

describe.runIf(hasDb)("POST /api/auth/register (integration)", () => {
  const email = `m02-reg-${Date.now()}@example.com`;
  const emailWithAvatar = `m02-avatar-${Date.now()}@example.com`;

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
    await db.delete(users).where(eq(users.email, emailWithAvatar));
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

  it("should_store_processed_webp_in_db_and_serve_from_db", async () => {
    const png = await sharp({
      create: {
        width: 400,
        height: 400,
        channels: 3,
        background: { r: 200, g: 80, b: 40 },
      },
    })
      .png()
      .toBuffer();

    const form = new FormData();
    form.set("displayName", "Avatar User");
    form.set("email", emailWithAvatar);
    form.set("password", "password123");
    form.set(
      "avatar",
      new File([png], "face.png", { type: "image/png" }) as unknown as Blob,
      "face.png",
    );

    const res = await registerPost(
      new Request("http://localhost/api/auth/register", {
        method: "POST",
        body: form,
      }),
    );
    expect(res.status).toBe(201);
    const body = (await res.json()) as {
      user: { id: string; avatarUrl: string | null };
    };
    expect(body.user.avatarUrl).toBe(`/api/auth/avatar/${body.user.id}`);

    const db = getDb();
    const rows = await db
      .select({
        avatarData: users.avatarData,
        avatarContentType: users.avatarContentType,
        avatarUrl: users.avatarUrl,
      })
      .from(users)
      .where(eq(users.email, emailWithAvatar))
      .limit(1);
    expect(rows[0]?.avatarContentType).toBe("image/webp");
    expect(rows[0]?.avatarData?.byteLength).toBeGreaterThan(0);
    expect(rows[0]?.avatarUrl).toBe(body.user.avatarUrl);

    const getRes = await avatarGet(
      new Request(`http://localhost${body.user.avatarUrl}`),
      { params: Promise.resolve({ userId: body.user.id }) },
    );
    expect(getRes.status).toBe(200);
    expect(getRes.headers.get("content-type")).toBe("image/webp");
    const served = Buffer.from(await getRes.arrayBuffer());
    expect(served.byteLength).toBeGreaterThan(0);
    const meta = await sharp(served).metadata();
    expect(meta.format).toBe("webp");
    expect(meta.width).toBe(192);
  });
});
