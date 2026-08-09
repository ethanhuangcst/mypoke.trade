import { and, desc, eq } from "drizzle-orm";
import { getCard } from "@/lib/tcgdex/client";
import { parsePrintLangFilter } from "@/lib/tcgdex/langs";
import type { CardDetailDto } from "@/lib/tcgdex/types";
import { getDb } from "@/lib/db/client";
import { cardCopies, valuations, type CardCopyRow } from "@/lib/db/schema";
import type { ConditionCode } from "./conditions";
import { filterEnrichedCopies } from "./filter-copies";
import type {
  CreateOwnedCopyInput,
  CreateWantedCopyInput,
} from "./schemas";
import { sumOfficialUsd } from "./total";

export class WantAlreadyExistsError extends Error {
  constructor() {
    super("WANT_ALREADY_EXISTS");
    this.name = "WantAlreadyExistsError";
  }
}

export type CopyDto = {
  id: string;
  userId: string;
  tcgdexCardId: string;
  status: "owned" | "previously_owned" | "wanted";
  conditionCode: ConditionCode | null;
  customImageUrl: string | null;
  leaveReasonCode: "sold" | "lost" | "other" | null;
  leaveNote: string | null;
  createdAt: string;
  updatedAt: string;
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
      // Copy is already saved; valuation persistence must not block owned create.
      console.error("[collection] valuation insert failed", err);
    }
  }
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

export type ListCopiesResult = {
  items: EnrichedCopyDto[];
  page: number;
  pageSize: number;
  hasMore: boolean;
  officialTotalUsd: number;
  pricedCount: number;
  unpricedCount: number;
};

async function enrichCopy(row: CardCopyRow): Promise<EnrichedCopyDto> {
  const base = toCopyDto(row);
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
    };
  } catch {
    return { ...base, card: null };
  }
}

export async function listCopiesByStatus(
  userId: string,
  status: "owned" | "wanted",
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

  const printFilter = opts.printLang
    ? parsePrintLangFilter(opts.printLang)
    : "all";

  const filtered = filterEnrichedCopies(enriched, {
    set: opts.set,
    rarity: opts.rarity,
    printFilter,
  });

  const totals = sumOfficialUsd(filtered.map((i) => i.card?.priceUsd));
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
