import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hashPassword } from "@/lib/auth/password";
import { getDb } from "@/lib/db/client";
import { cardCopies, users } from "@/lib/db/schema";
import {
  createOwnedCopy,
  createWantedCopy,
  getCopyForUser,
  listCopiesByStatus,
  listOwnedCopies,
  WantAlreadyExistsError,
} from "./service";

const hasDb = Boolean(
  process.env.DATABASE_URL || process.env.DATABASE_URL_TEST,
);

describe.runIf(hasDb)("collection service (integration)", () => {
  const email = `m03-svc-${Date.now()}@example.com`;
  let userId = "";

  beforeAll(async () => {
    if (process.env.DATABASE_URL_TEST && !process.env.DATABASE_URL) {
      process.env.DATABASE_URL = process.env.DATABASE_URL_TEST;
    }
    const db = getDb();
    const [row] = await db
      .insert(users)
      .values({
        email,
        displayName: "M03 Service",
        passwordHash: await hashPassword("password123"),
      })
      .returning();
    userId = row!.id;
  });

  afterAll(async () => {
    const db = getDb();
    await db.delete(users).where(eq(users.id, userId));
  });

  it("should_create_owned_copy_with_condition", async () => {
    const copy = await createOwnedCopy(userId, {
      tcgdexCardId: "base1-4",
      status: "owned",
      conditionCode: "NM",
    });
    expect(copy.id).toBeTruthy();
    expect(copy.status).toBe("owned");
    expect(copy.conditionCode).toBe("NM");
    expect(copy.tcgdexCardId).toBe("base1-4");

    const db = getDb();
    const rows = await db
      .select()
      .from(cardCopies)
      .where(eq(cardCopies.id, copy.id));
    expect(rows).toHaveLength(1);
  });

  it("should_list_owned_copies_for_user", async () => {
    await createOwnedCopy(userId, {
      tcgdexCardId: "base1-25",
      status: "owned",
      conditionCode: "LP",
    });
    const list = await listOwnedCopies(userId, { page: 1, pageSize: 24 });
    expect(list.items.length).toBeGreaterThanOrEqual(1);
    expect(list.items.every((i) => i.status === "owned")).toBe(true);
    expect(typeof list.officialTotalUsd).toBe("number");
  });

  it("should_attach_persisted_valuation_on_getCopyForUser", async () => {
    const copy = await createOwnedCopy(userId, {
      tcgdexCardId: `hydrate-${Date.now()}`,
      status: "owned",
      conditionCode: "LP",
      valuation: {
        valueUsd: 7.2,
        summary: "hydrated",
        sources: [{ kind: "test" }],
      },
    });
    const loaded = await getCopyForUser(userId, copy.id);
    expect(loaded.valuation?.amountUsd).toBe(7.2);
    expect(loaded.valuation?.status).toBe("ok");
    expect(loaded.valuation?.summary).toBe("hydrated");
  });

  it("should_sum_persisted_valuations_in_owned_total", async () => {
    const copy = await createOwnedCopy(userId, {
      tcgdexCardId: "base1-4",
      status: "owned",
      conditionCode: "NM",
      valuation: {
        valueUsd: 42.5,
        summary: "Reference estimate",
        sources: { mcp: { card_id: "base1-4" }, rag: { source_ids: [] } },
      },
    });
    const list = await listCopiesByStatus(userId, "owned", {
      page: 1,
      pageSize: 24,
    });
    const item = list.items.find((i) => i.id === copy.id);
    expect(item?.valuation?.amountUsd).toBe(42.5);
    expect(item?.valuation?.status).toBe("ok");
    expect(typeof list.valuationTotalUsd).toBe("number");
    expect(list.valuationTotalUsd).toBeGreaterThanOrEqual(42.5);
    expect(list.valuedCount).toBeGreaterThanOrEqual(1);
  });

  it("should_exclude_unvalued_owned_copies_from_valuation_total", async () => {
    await createOwnedCopy(userId, {
      tcgdexCardId: "base1-7",
      status: "owned",
      conditionCode: "LP",
    });
    const list = await listCopiesByStatus(userId, "owned", {
      page: 1,
      pageSize: 24,
    });
    const unvalued = list.items.find((i) => i.tcgdexCardId === "base1-7");
    expect(unvalued?.valuation).toBeUndefined();
    expect(list.unvaluedCount).toBeGreaterThanOrEqual(1);
  });

  it("should_create_wanted_copy_and_reject_duplicate", async () => {
    const copy = await createWantedCopy(userId, {
      tcgdexCardId: "base1-58",
      status: "wanted",
    });
    expect(copy.status).toBe("wanted");
    expect(copy.conditionCode).toBeNull();

    await expect(
      createWantedCopy(userId, {
        tcgdexCardId: "base1-58",
        status: "wanted",
      }),
    ).rejects.toBeInstanceOf(WantAlreadyExistsError);

    const list = await listCopiesByStatus(userId, "wanted", {
      page: 1,
      pageSize: 24,
    });
    expect(list.items.some((i) => i.id === copy.id)).toBe(true);
  });
});
