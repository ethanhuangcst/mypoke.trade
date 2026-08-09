import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import sharp from "sharp";
import type { ImageSearchClues } from "./vision";

/**
 * Few-shot visual exemplars for `image_search`.
 *
 * Injects `(card photo → clues JSON)` pairs before the user's photo in
 * `readCardFromImage`, mirroring how `suggest_condition` injects
 * `(photo → grade)` pairs (ADR-019). The exemplar set is chosen offline by the
 * background training job (specs/agent/train-by-exemplars.md) and written to
 * `test-cards/exemplars/selected-exemplars.json` (image_search section).
 *
 * Design:
 * - Production loads ONLY the files listed in `selected-exemplars.json`. If that
 *   config is absent (e.g. production without the dev pack, or before the job has
 *   run), returns an empty list and the caller degrades to single-image OCR.
 * - Each photo is resized to a compact thumbnail (long edge 512, JPEG q80) and
 *   cached in memory as a data URL — exemplars are references, not the subject.
 * - Never throws.
 */

export type ImageSearchExemplar = {
  file: string;
  dataUrl: string;
  /** Gold clues injected as the assistant turn (the output the model should produce). */
  clues: ImageSearchClues;
};

type ClueGoldEntry = {
  file: string;
  tcgdexCardId?: string;
  name?: string;
  localId?: string;
  setHint?: string | null;
  printLanguage?: string;
  confidence?: number;
};

type SelectedExemplarsConfig = {
  image_search?: {
    files?: string[];
  };
  suggest_condition?: unknown;
};

const THUMB_LONG_EDGE = 512;
const THUMB_QUALITY = 80;

function exemplarsDir(): string {
  return process.env.IMAGE_SEARCH_EXEMPLARS_DIR?.trim()
    ? resolve(process.env.IMAGE_SEARCH_EXEMPLARS_DIR.trim())
    : join(process.cwd(), "test-cards", "exemplars");
}

function readJson<T>(path: string): T | null {
  if (!existsSync(path)) return null;
  try {
    return JSON.parse(readFileSync(path, "utf8")) as T;
  } catch {
    return null;
  }
}

async function toThumbDataUrl(filePath: string): Promise<string | null> {
  if (!existsSync(filePath)) return null;
  try {
    const buf = await sharp(filePath)
      .rotate()
      .resize({
        width: THUMB_LONG_EDGE,
        height: THUMB_LONG_EDGE,
        fit: "inside",
        withoutEnlargement: true,
      })
      .jpeg({ quality: THUMB_QUALITY })
      .toBuffer();
    return `data:image/jpeg;base64,${buf.toString("base64")}`;
  } catch {
    return null;
  }
}

function cluesFromGold(g: ClueGoldEntry): ImageSearchClues {
  return {
    name: g.name,
    localId: g.localId,
    setHint: g.setHint ?? null,
    printLanguage: g.printLanguage,
    confidence: typeof g.confidence === "number" ? g.confidence : 1,
  };
}

function readClueGold(dir: string): Map<string, ClueGoldEntry> {
  const gold = readJson<{ entries?: ClueGoldEntry[] } | Record<string, ClueGoldEntry>>(
    join(dir, "exemplars-clue-gold.json"),
  );
  const byFile = new Map<string, ClueGoldEntry>();
  if (gold) {
    if (Array.isArray((gold as { entries?: ClueGoldEntry[] }).entries)) {
      for (const e of (gold as { entries: ClueGoldEntry[] }).entries) {
        if (e?.file) byFile.set(e.file, e);
      }
    } else {
      for (const [k, v] of Object.entries(gold as Record<string, ClueGoldEntry>)) {
        if (v && typeof v === "object") byFile.set(k, v as ClueGoldEntry);
      }
    }
  }
  return byFile;
}

/**
 * Build exemplars from an explicit file list (used by the eval/training scripts).
 * Reads clue gold + thumbnails for the given files. `exclude` omits a file
 * (leave-one-out). Files without clue gold or missing on disk are skipped.
 */
export async function buildImageSearchExemplarsFromFiles(
  files: string[],
  opts: { exclude?: string; dir?: string } = {},
): Promise<ImageSearchExemplar[]> {
  const dir = opts.dir ?? exemplarsDir();
  const gold = readClueGold(dir);
  const exemplars: ImageSearchExemplar[] = [];
  for (const file of files) {
    if (file === opts.exclude) continue;
    const g = gold.get(file);
    if (!g) continue;
    const dataUrl = await toThumbDataUrl(join(dir, file));
    if (!dataUrl) continue;
    exemplars.push({ file, dataUrl, clues: cluesFromGold(g) });
  }
  return exemplars;
}

type CacheEntry = {
  dir: string;
  filesKey: string;
  exemplars: ImageSearchExemplar[];
};

let cache: CacheEntry | null = null;

/**
 * Load (and memoize) the image_search exemplars chosen by the background job.
 *
 * Production reads `selected-exemplars.json` (image_search.files); each listed
 * file must have a clue-gold entry in `exemplars-clue-gold.json`. Pass `exclude`
 * to omit a specific file (leave-one-out eval so an exemplar is never evaluated
 * against itself).
 *
 * Returns an empty list when the config or clue gold is missing — the caller
 * then degrades to single-image OCR.
 */
export async function getImageSearchExemplars(
  opts: { exclude?: string } = {},
): Promise<ImageSearchExemplar[]> {
  const dir = exemplarsDir();
  const config = readJson<SelectedExemplarsConfig>(
    join(dir, "selected-exemplars.json"),
  );
  const files = config?.image_search?.files ?? [];
  const filesKey = files.join(",");

  if (cache && cache.dir === dir && cache.filesKey === filesKey && !opts.exclude) {
    return cache.exemplars;
  }

  if (files.length === 0) return [];

  const exemplars = await buildImageSearchExemplarsFromFiles(files, {
    exclude: opts.exclude,
    dir,
  });

  if (!opts.exclude) {
    cache = { dir, filesKey, exemplars };
  }
  return exemplars;
}

export function clearImageSearchExemplarCache(): void {
  cache = null;
}
