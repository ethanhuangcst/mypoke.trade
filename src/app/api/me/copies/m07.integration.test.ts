/** @vitest-environment node */
import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { GET as badgesGet } from "@/app/api/me/badges/route";
import { SESSION_COOKIE } from "@/lib/auth/constants";
import { hashPassword } from "@/lib/auth/password";
import { createSession } from "@/lib/auth/session";
import { getDb } from "@/lib/db/client";
import { cardCopies, users } from "@/lib/db/schema";
import { DELETE, PATCH } from "./[id]/route";
import { POST as noLongerOwned } from "./[id]/no-longer-owned/route";
import { GET, POST } from "./route";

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

describe.runIf(hasDb)("M07 copies + badges (integration)", () => {
  const email = `m07-api-${Date.now()}@example.com`;
  let userId = "";
  const cardWant = `m07-want-${Date.now()}`;
  const cardPrev = `m07-prev-${Date.now()}`;
  const cardOwned = `m07-owned-${Date.now()}`;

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
        displayName: "M07 API",
        passwordHash: await hashPassword("password123"),
      })
      .returning();
    userId = row!.id;
    sessionToken = (await createSession(userId)).token;
  });

  afterAll(async () => {
    const db = getDb();
    await db.delete(users).where(eq(users.id, userId));
    sessionToken = "";
  });

  it("should_create_previous_and_reject_duplicate", async () => {
    const first = await POST(
      new Request("http://localhost/api/me/copies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tcgdexCardId: cardPrev,
          status: "previously_owned",
          leaveReasonCode: "sold",
        }),
      }),
    );
    expect(first.status).toBe(201);

    const dup = await POST(
      new Request("http://localhost/api/me/copies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tcgdexCardId: cardPrev,
          status: "previously_owned",
          leaveReasonCode: "lost",
        }),
      }),
    );
    expect(dup.status).toBe(409);
    const err = (await dup.json()) as { message_key: string };
    expect(err.message_key).toBe("previous.error.alreadyExists");
  });

  it("should_clear_want_when_creating_owned", async () => {
    const want = await POST(
      new Request("http://localhost/api/me/copies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tcgdexCardId: cardWant, status: "wanted" }),
      }),
    );
    expect(want.status).toBe(201);

    const owned = await POST(
      new Request("http://localhost/api/me/copies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tcgdexCardId: cardWant,
          status: "owned",
          conditionCode: "LP",
        }),
      }),
    );
    expect(owned.status).toBe(201);

    const db = getDb();
    const wants = await db
      .select()
      .from(cardCopies)
      .where(
        and(
          eq(cardCopies.userId, userId),
          eq(cardCopies.tcgdexCardId, cardWant),
          eq(cardCopies.status, "wanted"),
        ),
      );
    expect(wants.length).toBe(0);
  });

  it("should_transition_owned_to_previous_via_no_longer_owned", async () => {
    const created = await POST(
      new Request("http://localhost/api/me/copies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tcgdexCardId: cardOwned,
          status: "owned",
          conditionCode: "NM",
        }),
      }),
    );
    const { copy } = (await created.json()) as { copy: { id: string } };

    const res = await noLongerOwned(
      new Request(`http://localhost/api/me/copies/${copy.id}/no-longer-owned`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          leaveReasonCode: "other",
          leaveNote: "traded",
        }),
      }),
      { params: Promise.resolve({ id: copy.id }) },
    );
    expect(res.status).toBe(201);
    const body = (await res.json()) as {
      copy: { status: string; leaveReasonCode: string; leaveNote: string };
    };
    expect(body.copy.status).toBe("previously_owned");
    expect(body.copy.leaveReasonCode).toBe("other");
    expect(body.copy.leaveNote).toBe("traded");

    const list = await GET(
      new Request(
        "http://localhost/api/me/copies?status=previously_owned&pageSize=48",
      ),
    );
    expect(list.status).toBe(200);
    const listed = (await list.json()) as {
      items: Array<{ tcgdexCardId: string }>;
    };
    expect(
      listed.items.some((i) => i.tcgdexCardId === cardOwned),
    ).toBe(true);
  });

  it("should_patch_previous_reason_and_delete", async () => {
    const db = getDb();
    const rows = await db
      .select()
      .from(cardCopies)
      .where(
        and(
          eq(cardCopies.userId, userId),
          eq(cardCopies.tcgdexCardId, cardOwned),
          eq(cardCopies.status, "previously_owned"),
        ),
      )
      .limit(1);
    const id = rows[0]!.id;

    const patched = await PATCH(
      new Request(`http://localhost/api/me/copies/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ leaveReasonCode: "lost" }),
      }),
      { params: Promise.resolve({ id }) },
    );
    expect(patched.status).toBe(200);

    const del = await DELETE(
      new Request(`http://localhost/api/me/copies/${id}`, { method: "DELETE" }),
      { params: Promise.resolve({ id }) },
    );
    expect(del.status).toBe(204);
  });

  it("should_return_relationship_badges", async () => {
    await POST(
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
    const res = await badgesGet(
      new Request("http://localhost/api/me/badges?ids=base1-4,base1-25"),
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      badges: Record<string, { owned: boolean; wanted: boolean }>;
    };
    expect(body.badges["base1-4"]?.owned).toBe(true);
  });
});
