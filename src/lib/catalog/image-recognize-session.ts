import type { FinishPayloadByTask } from "@/agent/schemas";
import type { CatalogFilters } from "@/lib/catalog/filters";
import { RARITY_OPTIONS } from "@/lib/tcgdex/client";
import type { PrintLangFilter } from "@/lib/tcgdex/langs";

export type ImageRecognizeClues = FinishPayloadByTask["image_search"]["clues"];

export type ImageRecognizeSession = {
  previewUrl: string;
  clues: ImageRecognizeClues;
  query: string;
};

const KEY = "mypoke.imageRecognize.v1";
const MAX_PERSIST_PREVIEW_CHARS = 400_000;

/** Survives App Router soft navigations within the same JS realm. */
let memorySession: ImageRecognizeSession | null = null;

export function saveImageRecognizeSession(
  session: ImageRecognizeSession,
): void {
  memorySession = session;
  if (typeof sessionStorage === "undefined") return;
  try {
    const previewUrl =
      session.previewUrl.length <= MAX_PERSIST_PREVIEW_CHARS
        ? session.previewUrl
        : "";
    sessionStorage.setItem(
      KEY,
      JSON.stringify({
        previewUrl,
        clues: session.clues,
        query: session.query,
      } satisfies ImageRecognizeSession),
    );
  } catch {
    /* quota / private mode — memory session still used */
  }
}

export function loadImageRecognizeSession(): ImageRecognizeSession | null {
  if (memorySession) return memorySession;
  if (typeof sessionStorage === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ImageRecognizeSession;
    if (!parsed?.clues) return null;
    memorySession = {
      previewUrl: parsed.previewUrl ?? "",
      clues: parsed.clues,
      query: parsed.query ?? queryFromClues(parsed.clues),
    };
    return memorySession;
  } catch {
    return null;
  }
}

export function clearImageRecognizeSession(): void {
  memorySession = null;
  if (typeof sessionStorage === "undefined") return;
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

/** Parse `041/063`, `047/063 C`, or `041` from VL localId / raw OCR. */
export function parseCollectorNumber(raw?: string | null): {
  localId?: string;
  setTotal?: number;
} {
  if (!raw?.trim()) return {};
  const trimmed = raw.trim();
  const withTotal = trimmed.match(
    /([A-Za-z0-9%-]+?)\s*[\/／]\s*(\d{1,4})(?:\s*[A-Za-z])?/,
  );
  if (withTotal) {
    const localId = withTotal[1]?.trim();
    const setTotal = Number(withTotal[2]);
    return {
      localId: localId || undefined,
      setTotal: Number.isFinite(setTotal) ? setTotal : undefined,
    };
  }
  const beforeSlash = trimmed.split(/[\/／]/)[0]?.trim();
  return { localId: beforeSlash || undefined };
}

function normalizeLocalId(raw?: string): string | undefined {
  return parseCollectorNumber(raw).localId;
}

/** Prefill search: `name localId` when both exist (space-separated AND query). */
export function queryFromClues(clues: ImageRecognizeClues): string {
  const name = clues.name?.trim();
  const localId = normalizeLocalId(clues.localId);
  if (name && localId) return `${name} ${localId}`;
  return (name || localId || "").trim();
}

/**
 * Map VL rarity hint to a TCGdex filter value, or `all` if unknown.
 * JA corner letters: C/U/R. Never treat the word「レアリティ」as Rare.
 */
export function normalizeRarityHint(raw?: string | null): string {
  if (!raw?.trim()) return "all";
  const t = raw.trim();
  if (/^(none|null|n\/a|-|—|未知|不明)$/i.test(t)) return "all";
  if ((RARITY_OPTIONS as readonly string[]).includes(t)) return t;
  const ci = RARITY_OPTIONS.find(
    (r) => r.toLowerCase() === t.toLowerCase(),
  );
  if (ci) return ci;
  // Single-letter JA rarity marks (exact)
  if (/^c$/i.test(t)) return "Common";
  if (/^u$/i.test(t)) return "Uncommon";
  if (/^r$/i.test(t)) return "Rare";
  const compact = t.replace(/\s+/g, " ").toLowerCase();
  const aliases: Record<string, (typeof RARITY_OPTIONS)[number]> = {
    rare: "Rare",
    "rare holo": "Rare Holo",
    holo: "Rare Holo",
    "holo rare": "Rare Holo",
    ur: "Ultra Rare",
    "ultra rare": "Ultra Rare",
    sr: "Secret Rare",
    "secret rare": "Secret Rare",
    common: "Common",
    uncommon: "Uncommon",
    promo: "Promo",
    レア: "Rare",
  };
  return aliases[compact] ?? "all";
}

/**
 * Correct common VL set misreads using collector total (e.g. 041/063 → M1S).
 * Mega Symphonia is M1S (official 63); Scarlet ex is SV1S (official 78).
 */
export function normalizeSetHint(
  setHint?: string | null,
  opts?: { setTotal?: number; localIdRaw?: string | null },
): string {
  const raw = setHint?.trim();
  if (!raw || raw.toLowerCase() === "all") return "all";

  let set = raw;
  if (/^sv1s$/i.test(raw)) set = "SV1S";
  else if (/^sv1v$/i.test(raw)) set = "SV1V";
  else if (/^m1s$/i.test(raw)) set = "M1S";
  else if (/^m1l$/i.test(raw)) set = "M1L";

  const setTotal =
    opts?.setTotal ?? parseCollectorNumber(opts?.localIdRaw).setTotal;

  if (/^SV1S$/i.test(set) && setTotal === 63) return "M1S";
  if (/^SV1V$/i.test(set) && setTotal === 63) return "M1S";
  if (/^M1S$/i.test(set) && setTotal === 78) return "SV1S";

  return set;
}

function setTotalFromClues(clues: ImageRecognizeClues): number | undefined {
  const fromLocal = parseCollectorNumber(clues.localId).setTotal;
  if (fromLocal) return fromLocal;
  for (const line of clues.rawText ?? []) {
    const total = parseCollectorNumber(line).setTotal;
    if (total) return total;
  }
  return undefined;
}

export function filtersFromClues(
  clues: ImageRecognizeClues,
): Pick<CatalogFilters, "set" | "rarity" | "printLang"> {
  const print = clues.printLanguage;
  const printLang: PrintLangFilter =
    print === "en" || print === "zh-tw" || print === "ja" ? print : "all";
  const set = normalizeSetHint(clues.setHint, {
    setTotal: setTotalFromClues(clues),
    localIdRaw: clues.localId,
  });
  return {
    set,
    rarity: normalizeRarityHint(clues.rarityHint),
    printLang,
  };
}
