import { and, desc, eq, inArray } from "drizzle-orm";
import { getCard } from "@/lib/tcgdex/client";
import { parsePrintLangFilter } from "@/lib/tcgdex/langs";
import type { CardDetailDto } from "@/lib/tcgdex/types";
import { getDb } from "@/lib/db/client";
import {
  cardCopies,
  valuations,
  type CardCopyRow,
} from "@/lib/db/schema";
import type { ConditionCode } from "./conditions";
import { filterEnrichedCopies } from "./filter-copies";
import { parseLeaveReason, type LeaveReasonCode } from "./leave-reasons";
import type {
  CreateOwnedCopyInput,
  CreatePreviouslyOwnedCopyInput,
  CreateWantedCopyInput,
} from "./schemas";
import { sumOfficialUsd, sumValuations } from "./total";

export class WantAlreadyExistsError extends Error {
  constructor() {
    super("WANT_ALREADY_EXISTS");
    this.name = "WantAlreadyExistsError";
  }
}

export class PreviousAlreadyExistsError extends Error {
  constructor() {
    super("PREVIOUS_ALREADY_EXISTS");
    this.name = "PreviousAlreadyExistsError";
  }
}

export class CopyNotFoundError extends Error {
  constructor() {
    super("COPY_NOT_FOUND");
    this.name = "CopyNotFoundError";
  }
}

export class CopyConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CopyConflictError";
  }
}

export type CopyDto = {
  id: string;
  userId: string;
  tcgdexCardId: string;
  status: "owned" | "previously_owned" | "wanted";
  conditionCode: ConditionCode | null;
  customImageUrl: string | null;
  leaveReasonCode: LeaveReasonCode | null;
  leaveNote: string | null;
  createdAt: string;
  updatedAt: string;
};

export type CopyValuationDto = {
  amountUsd: number;
  currency: string;
  status: "ok" | "unavailable" | "error";
  createdAt: string;
  summary?: string;
  sources?: unknown;
};

export type EnrichedCopyDto = CopyDto & {
  card: Pick<
    CardDetailDto,
    | "id"
    | "name"
    | "localId"
    | "setId"
    | "setName"
    | "imageUrl"
    | "rarity"
    | "priceUsd"
    | "printLanguage"
  > | null;
  /** Latest persisted AI valuation for this copy (owned only). */
  valuation?: CopyValuationDto;
};

export type RelationshipBadges = {
  owned: boolean;
  previouslyOwned: boolean;
  wanted: boolean;
};

function toCopyDto(row: CardCopyRow): CopyDto {
  return {
    id: row.id,
    userId: row.userId,
    tcgdexCardId: row.tcgdexCardId,
    status: row.status,
    conditionCode: row.conditionCode,
    customImageUrl: row.customImageUrl,
    leaveReasonCode: row.leaveReasonCode,
    leaveNote: row.leaveNote,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function isUniqueViolation(err: unknown): boolean {
  let current: unknown = err;
  for (let i = 0; i < 4 && current; i++) {
    const code = (current as { code?: string }).code;
    if (code === "23505") return true;
    current = (current as { cause?: unknown }).cause;
  }
  return false;
}

async function deleteWantForCard(
  userId: string,
  tcgdexCardId: string,
): Promise<void> {
  const db = getDb();
  await db
    .delete(cardCopies)
    .where(
      and(
        eq(cardCopies.userId, userId),
        eq(cardCopies.tcgdexCardId, tcgdexCardId),
        eq(cardCopies.status, "wanted"),
      ),
    );
}

export async function deletePreviousForCard(
  userId: string,
  tcgdexCardId: string,
): Promise<void> {
  const db = getDb();
  await db
    .delete(cardCopies)
    .where(
      and(
        eq(cardCopies.userId, userId),
        eq(cardCopies.tcgdexCardId, tcgdexCardId),
        eq(cardCopies.status, "previously_owned"),
      ),
    );
}

export async function createOwnedCopy(
  userId: string,
  input: CreateOwnedCopyInput,
): Promise<CopyDto> {
  const db = getDb();
  const [row] = await db
    .insert(cardCopies)
    .values({
      userId,
      tcgdexCardId: input.tcgdexCardId,
      status: "owned",
      conditionCode: input.conditionCode,
      customImageUrl: input.customImageUrl ?? null,
    })
    .returning();
  if (!row) {
    throw new Error("INSERT_COPY_FAILED");
  }
  if (input.valuation) {
    try {
      await db.insert(valuations).values({
        copyId: row.id,
        amountUsd: input.valuation.valueUsd,
        currency: "USD",
        summary: input.valuation.summary,
        sourcesJson: input.valuation.sources as object,
        status: "ok",
      });
    } catch (err) {
      console.error("[collection] valuation insert failed", err);
    }
  }
  await deleteWantForCard(userId, input.tcgdexCardId);
  await deletePreviousForCard(userId, input.tcgdexCardId);
  return toCopyDto(row);
}

export async function createWantedCopy(
  userId: string,
  input: CreateWantedCopyInput,
): Promise<CopyDto> {
  const db = getDb();
  try {
    const [row] = await db
      .insert(cardCopies)
      .values({
        userId,
        tcgdexCardId: input.tcgdexCardId,
        status: "wanted",
        conditionCode: null,
      })
      .returning();
    if (!row) {
      throw new Error("INSERT_COPY_FAILED");
    }
    return toCopyDto(row);
  } catch (err) {
    if (isUniqueViolation(err)) {
      throw new WantAlreadyExistsError();
    }
    throw err;
  }
}

export async function createPreviouslyOwnedCopy(
  userId: string,
  input: CreatePreviouslyOwnedCopyInput,
): Promise<CopyDto> {
  const leave = parseLeaveReason({
    leaveReasonCode: input.leaveReasonCode,
    leaveNote: input.leaveNote,
  });
  const db = getDb();
  try {
    const [row] = await db
      .insert(cardCopies)
      .values({
        userId,
        tcgdexCardId: input.tcgdexCardId,
        status: "previously_owned",
        conditionCode: null,
        leaveReasonCode: leave.leaveReasonCode,
        leaveNote: leave.leaveNote,
      })
      .returning();
    if (!row) {
      throw new Error("INSERT_COPY_FAILED");
    }
    return toCopyDto(row);
  } catch (err) {
    if (isUniqueViolation(err)) {
      throw new PreviousAlreadyExistsError();
    }
    throw err;
  }
}

export async function getCopyForUser(
  userId: string,
  copyId: string,
): Promise<EnrichedCopyDto> {
  const db = getDb();
  const rows = await db
    .select()
    .from(cardCopies)
    .where(and(eq(cardCopies.id, copyId), eq(cardCopies.userId, userId)))
    .limit(1);
  const row = rows[0];
  if (!row) throw new CopyNotFoundError();
  return enrichCopy(row);
}

export async function updateOwnedCopy(
  userId: string,
  copyId: string,
  conditionCode: ConditionCode,
  opts?: {
    customImageUrl?: string | null;
    valuation?: {
      valueUsd: number;
      summary: string;
      sources: unknown;
      disclaimerKey?: string;
    };
  },
): Promise<CopyDto> {
  const db = getDb();
  const existing = await db
    .select()
    .from(cardCopies)
    .where(and(eq(cardCopies.id, copyId), eq(cardCopies.userId, userId)))
    .limit(1);
  const row = existing[0];
  if (!row) throw new CopyNotFoundError();
  if (row.status !== "owned") {
    throw new CopyConflictError("NOT_OWNED");
  }
  const set: Record<string, unknown> = { conditionCode, updatedAt: new Date() };
  if (opts && "customImageUrl" in opts) {
    set.customImageUrl = opts.customImageUrl ?? null;
  }
  const [updated] = await db
    .update(cardCopies)
    .set(set)
    .where(eq(cardCopies.id, copyId))
    .returning();
  if (!updated) throw new Error("UPDATE_FAILED");
  if (opts?.valuation) {
    try {
      await db.delete(valuations).where(eq(valuations.copyId, copyId));
      await db.insert(valuations).values({
        copyId: copyId,
        amountUsd: opts.valuation.valueUsd,
        currency: "USD",
        summary: opts.valuation.summary,
        sourcesJson: opts.valuation.sources as object,
        status: "ok",
      });
    } catch (err) {
      console.error("[collection] valuation upsert failed", err);
    }
  }
  return toCopyDto(updated);
}

export async function updatePreviousLeaveReason(
  userId: string,
  copyId: string,
  leaveReasonCode: string,
  leaveNote?: string | null,
): Promise<CopyDto> {
  const leave = parseLeaveReason({ leaveReasonCode, leaveNote });
  const db = getDb();
  const existing = await db
    .select()
    .from(cardCopies)
    .where(and(eq(cardCopies.id, copyId), eq(cardCopies.userId, userId)))
    .limit(1);
  const row = existing[0];
  if (!row) throw new CopyNotFoundError();
  if (row.status !== "previously_owned") {
    throw new CopyConflictError("NOT_PREVIOUS");
  }
  const [updated] = await db
    .update(cardCopies)
    .set({
      leaveReasonCode: leave.leaveReasonCode,
      leaveNote: leave.leaveNote,
      updatedAt: new Date(),
    })
    .where(eq(cardCopies.id, copyId))
    .returning();
  if (!updated) throw new Error("UPDATE_FAILED");
  return toCopyDto(updated);
}

export async function upsertPreviousFromOwned(
  userId: string,
  ownedCopyId: string,
  leaveReasonCode: string,
  leaveNote?: string | null,
): Promise<CopyDto> {
  const leave = parseLeaveReason({ leaveReasonCode, leaveNote });
  const db = getDb();
  const existing = await db
    .select()
    .from(cardCopies)
    .where(and(eq(cardCopies.id, ownedCopyId), eq(cardCopies.userId, userId)))
    .limit(1);
  const owned = existing[0];
  if (!owned) throw new CopyNotFoundError();
  if (owned.status !== "owned") {
    throw new CopyConflictError("NOT_OWNED");
  }

  await db.delete(valuations).where(eq(valuations.copyId, owned.id));
  await db.delete(cardCopies).where(eq(cardCopies.id, owned.id));

  const prevRows = await db
    .select()
    .from(cardCopies)
    .where(
      and(
        eq(cardCopies.userId, userId),
        eq(cardCopies.tcgdexCardId, owned.tcgdexCardId),
        eq(cardCopies.status, "previously_owned"),
      ),
    )
    .limit(1);

  if (prevRows[0]) {
    const [updated] = await db
      .update(cardCopies)
      .set({
        leaveReasonCode: leave.leaveReasonCode,
        leaveNote: leave.leaveNote,
        updatedAt: new Date(),
      })
      .where(eq(cardCopies.id, prevRows[0].id))
      .returning();
    if (!updated) throw new Error("UPDATE_FAILED");
    return toCopyDto(updated);
  }

  const [created] = await db
    .insert(cardCopies)
    .values({
      userId,
      tcgdexCardId: owned.tcgdexCardId,
      status: "previously_owned",
      conditionCode: null,
      leaveReasonCode: leave.leaveReasonCode,
      leaveNote: leave.leaveNote,
    })
    .returning();
  if (!created) throw new Error("INSERT_COPY_FAILED");
  return toCopyDto(created);
}

export async function deleteCopy(
  userId: string,
  copyId: string,
): Promise<void> {
  const db = getDb();
  const existing = await db
    .select()
    .from(cardCopies)
    .where(and(eq(cardCopies.id, copyId), eq(cardCopies.userId, userId)))
    .limit(1);
  if (!existing[0]) throw new CopyNotFoundError();
  await db.delete(valuations).where(eq(valuations.copyId, copyId));
  await db.delete(cardCopies).where(eq(cardCopies.id, copyId));
}

export async function getRelationshipBadges(
  userId: string,
  cardIds: string[],
): Promise<Record<string, RelationshipBadges>> {
  const out: Record<string, RelationshipBadges> = {};
  for (const id of cardIds) {
    out[id] = { owned: false, previouslyOwned: false, wanted: false };
  }
  if (!cardIds.length) return out;

  const db = getDb();
  const rows = await db
    .select({
      tcgdexCardId: cardCopies.tcgdexCardId,
      status: cardCopies.status,
    })
    .from(cardCopies)
    .where(
      and(
        eq(cardCopies.userId, userId),
        inArray(cardCopies.tcgdexCardId, cardIds),
      ),
    );

  for (const row of rows) {
    const bucket = out[row.tcgdexCardId];
    if (!bucket) continue;
    if (row.status === "owned") bucket.owned = true;
    if (row.status === "previously_owned") bucket.previouslyOwned = true;
    if (row.status === "wanted") bucket.wanted = true;
  }
  return out;
}

export type ListCopiesResult = {
  items: EnrichedCopyDto[];
  page: number;
  pageSize: number;
  hasMore: boolean;
  officialTotalUsd: number;
  pricedCount: number;
  unpricedCount: number;
  /** Sum of persisted AI valuations (owned only); copies without a usable
   * valuation are excluded from the sum but still listed. */
  valuationTotalUsd: number;
  valuedCount: number;
  unvaluedCount: number;
};

async function enrichCopy(row: CardCopyRow): Promise<EnrichedCopyDto> {
  const base = toCopyDto(row);
  let valuation: CopyValuationDto | undefined;
  if (row.status === "owned") {
    const map = await fetchLatestValuations([row.id]);
    valuation = map.get(row.id);
  }
  try {
    const card = await getCard(row.tcgdexCardId);
    return {
      ...base,
      card: {
        id: card.id,
        name: card.name,
        localId: card.localId,
        setId: card.setId,
        setName: card.setName,
        imageUrl: card.imageUrl,
        rarity: card.rarity,
        priceUsd: card.priceUsd,
        printLanguage: card.printLanguage,
      },
      ...(valuation ? { valuation } : {}),
    };
  } catch {
    return { ...base, card: null, ...(valuation ? { valuation } : {}) };
  }
}

/** Fetch the most recent valuation per copy for the given copy ids. */
async function fetchLatestValuations(
  copyIds: string[],
): Promise<Map<string, CopyValuationDto>> {
  const map = new Map<string, CopyValuationDto>();
  if (!copyIds.length) return map;
  const db = getDb();
  const rows = await db
    .select()
    .from(valuations)
    .where(inArray(valuations.copyId, copyIds))
    .orderBy(desc(valuations.createdAt));
  for (const row of rows) {
    if (map.has(row.copyId)) continue; // first is latest (ordered desc)
    map.set(row.copyId, {
      amountUsd: row.amountUsd,
      currency: row.currency,
      status: row.status,
      createdAt: row.createdAt.toISOString(),
      summary: row.summary,
      sources: row.sourcesJson,
    });
  }
  return map;
}

export async function listCopiesByStatus(
  userId: string,
  status: "owned" | "wanted" | "previously_owned",
  opts: {
    set?: string;
    rarity?: string;
    printLang?: string;
    page?: number;
    pageSize?: number;
  },
): Promise<ListCopiesResult> {
  const page = opts.page ?? 1;
  const pageSize = opts.pageSize ?? 24;
  const db = getDb();

  const rows = await db
    .select()
    .from(cardCopies)
    .where(and(eq(cardCopies.userId, userId), eq(cardCopies.status, status)))
    .orderBy(desc(cardCopies.createdAt));

  const enriched = await Promise.all(rows.map((row) => enrichCopy(row)));

  // Attach latest persisted AI valuation to owned copies (M10 binder total).
  if (status === "owned" && enriched.length) {
    const valuationMap = await fetchLatestValuations(
      enriched.map((c) => c.id),
    );
    for (const copy of enriched) {
      const valuation = valuationMap.get(copy.id);
      if (valuation) copy.valuation = valuation;
    }
  }

  const printFilter = opts.printLang
    ? parsePrintLangFilter(opts.printLang)
    : "all";

  const filtered = filterEnrichedCopies(enriched, {
    set: opts.set,
    rarity: opts.rarity,
    printFilter,
  });

  const totals = sumOfficialUsd(filtered.map((i) => i.card?.priceUsd));
  const valuationTotals = sumValuations(
    status === "owned" ? filtered.map((i) => i.valuation) : [],
  );
  const start = (page - 1) * pageSize;
  const pageItems = filtered.slice(start, start + pageSize);

  return {
    items: pageItems,
    page,
    pageSize,
    hasMore: start + pageSize < filtered.length,
    officialTotalUsd: totals.total,
    pricedCount: totals.counted,
    unpricedCount: totals.skipped,
    valuationTotalUsd: valuationTotals.total,
    valuedCount: valuationTotals.counted,
    unvaluedCount: valuationTotals.skipped,
  };
}

/** @deprecated Prefer listCopiesByStatus("owned", …) */
export async function listOwnedCopies(
  userId: string,
  opts: {
    set?: string;
    rarity?: string;
    printLang?: string;
    page?: number;
    pageSize?: number;
  },
): Promise<ListCopiesResult> {
  return listCopiesByStatus(userId, "owned", opts);
}
