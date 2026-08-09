import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hashPassword } from "@/lib/auth/password";
import { getDb } from "@/lib/db/client";
import { cardCopies, users } from "@/lib/db/schema";
import {
  createOwnedCopy,
  createWantedCopy,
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
