/**
 * M07 smoke: previous create, list, no-longer-owned path via service APIs
 * against App DB (+ optional TCGdex enrich on list).
 */
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { and, eq } from "drizzle-orm";
import { hashPassword } from "../src/lib/auth/password";
import { getDb } from "../src/lib/db/client";
import { cardCopies, users } from "../src/lib/db/schema";
import {
  createOwnedCopy,
  createPreviouslyOwnedCopy,
  createWantedCopy,
  deleteCopy,
  getRelationshipBadges,
  listCopiesByStatus,
  upsertPreviousFromOwned,
} from "../src/lib/collection/service";

function loadEnv(): void {
  for (const name of [".env", ".env.local"] as const) {
    const path = resolve(process.cwd(), name);
    if (!existsSync(path)) continue;
    for (const line of readFileSync(path, "utf8").split("\n")) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eqIdx = trimmed.indexOf("=");
      if (eqIdx <= 0) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      let value = trimmed.slice(eqIdx + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      process.env[key] = value;
    }
  }
}

loadEnv();

async function main() {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL required");
  }
  const email = `smoke-m07-${Date.now()}@example.com`;
  const db = getDb();
  const [user] = await db
    .insert(users)
    .values({
      email,
      displayName: "Smoke M07",
      passwordHash: await hashPassword("password123"),
    })
    .returning();
  if (!user) throw new Error("user insert failed");

  try {
    const want = await createWantedCopy(user.id, {
      tcgdexCardId: "base1-4",
      status: "wanted",
    });
    const owned = await createOwnedCopy(user.id, {
      tcgdexCardId: "base1-4",
      status: "owned",
      conditionCode: "NM",
    });
    const wantsLeft = await db
      .select()
      .from(cardCopies)
      .where(
        and(
          eq(cardCopies.userId, user.id),
          eq(cardCopies.id, want.id),
        ),
      );
    if (wantsLeft.length) throw new Error("want not cleared on own");

    const previous = await upsertPreviousFromOwned(
      user.id,
      owned.id,
      "sold",
      null,
    );
    if (previous.status !== "previously_owned") {
      throw new Error("expected previously_owned");
    }

    const listed = await listCopiesByStatus(user.id, "previously_owned", {});
    if (!listed.items.some((i) => i.id === previous.id)) {
      throw new Error("previous not listed");
    }

    const badges = await getRelationshipBadges(user.id, ["base1-4"]);
    if (!badges["base1-4"]?.previouslyOwned) {
      throw new Error("badge missing previouslyOwned");
    }

    await createPreviouslyOwnedCopy(user.id, {
      tcgdexCardId: "base1-25",
      status: "previously_owned",
      leaveReasonCode: "lost",
    });
    await deleteCopy(
      user.id,
      (
        await listCopiesByStatus(user.id, "previously_owned", {
          pageSize: 48,
        })
      ).items.find((i) => i.tcgdexCardId === "base1-25")!.id,
    );

    console.log("smoke:m07 passed");
  } finally {
    await db.delete(users).where(eq(users.email, email));
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
