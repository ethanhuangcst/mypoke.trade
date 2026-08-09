import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import sharp from "sharp";

/**
 * Few-shot visual exemplars for `suggest_condition`.
 *
 * Uses the real graded photos in `test-cards/exemplars/` (origin=grading, two per
 * TCGplayer tier: NM / LP / MP / HP / DMG) as labeled reference images injected into
 * the VL prompt so the model can calibrate against concrete examples of each grade
 * without fine-tuning.
 *
 * Design (ADR-019):
 * - One representative photo per grade by default (cost/latency balance); the
 *   count is configurable via `GRADING_EXEMPLARS_PER_GRADE`.
 * - Photos are resized to a compact thumbnail (long edge 512, JPEG q80) and
 *   cached in memory as data URLs — exemplars are references, not the subject.
 * - If the directory or manifest is missing (e.g. production without the dev
 *   asset pack), returns an empty list and the caller degrades to text-only
 *   rubric. Never throws.
 */

export type GradingExemplar = {
  grade: string;
  file: string;
  dataUrl: string;
  note: string;
};

export type GradingManifestCard = {
  file: string;
  condition: string;
  tcgraderGrade: number;
  tcgraderQuality: string;
  card: string;
  origin?: string;
};

export type GradingManifest = {
  cards: GradingManifestCard[];
  visibleConditionNotes?: Record<string, string>;
};

type SelectedConditionConfig = {
  suggest_condition?: {
    /** Files per grade, chosen offline by the background training job. */
    perGrade?: Partial<Record<string, string[]>>;
  };
};

const GRADES = ["NM", "LP", "MP", "HP", "DMG"] as const;
const THUMB_LONG_EDGE = 512;
const THUMB_QUALITY = 80;

function exemplarsDir(): string {
  return process.env.GRADING_EXEMPLARS_DIR?.trim()
    ? resolve(process.env.GRADING_EXEMPLARS_DIR.trim())
    : join(process.cwd(), "test-cards", "exemplars");
}

function perGrade(): number {
  const raw = Number.parseInt(process.env.GRADING_EXEMPLARS_PER_GRADE ?? "", 10);
  if (Number.isFinite(raw) && raw >= 0) return Math.min(raw, 2);
  return 1;
}

function readManifest(dir: string): GradingManifest | null {
  const manifestPath = join(dir, "manifest.json");
  if (!existsSync(manifestPath)) return null;
  try {
    return JSON.parse(readFileSync(manifestPath, "utf8")) as GradingManifest;
  } catch {
    return null;
  }
}

function readSelectedConditionConfig(dir: string): SelectedConditionConfig | null {
  const path = join(dir, "selected-exemplars.json");
  if (!existsSync(path)) return null;
  try {
    return JSON.parse(readFileSync(path, "utf8")) as SelectedConditionConfig;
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

type CacheEntry = {
  perGrade: number;
  dir: string;
  exemplars: GradingExemplar[];
};

let cache: CacheEntry | null = null;

/**
 * Build grading exemplars from an explicit per-grade file map (used by the
 * eval/training scripts). Reads manifest notes + thumbnails for the given
 * files. `exclude` omits a file (leave-one-out). Files missing on disk are
 * skipped. Does NOT memoize (caller controls caching).
 */
export async function buildGradingExemplarsFromFiles(
  perGradeFiles: Partial<Record<string, string[]>>,
  opts: { exclude?: string; dir?: string } = {},
): Promise<GradingExemplar[]> {
  const dir = opts.dir ?? exemplarsDir();
  const manifest = readManifest(dir);
  const notes = manifest?.visibleConditionNotes ?? {};
  const byFile = new Map((manifest?.cards ?? []).map((c) => [c.file, c]));
  const exemplars: GradingExemplar[] = [];
  for (const [grade, files] of Object.entries(perGradeFiles)) {
    if (!files) continue;
    for (const file of files) {
      if (file === opts.exclude) continue;
      const c = byFile.get(file);
      if (!c) continue;
      const dataUrl = await toThumbDataUrl(join(dir, file));
      if (!dataUrl) continue;
      const key = file.replace(/\.[^.]+$/, "");
      exemplars.push({ grade, file, dataUrl, note: notes[key] ?? "" });
    }
  }
  return exemplars;
}

/**
 * Load (and memoize) the grading exemplars. Returns one or more labeled
 * reference photos per grade as compact data URLs.
 *
 * Pass `exclude` to omit a specific file (used by `smoke:grading`
 * leave-one-out so an exemplar is never evaluated against itself).
 */
export async function getGradingExemplars(
  opts: { exclude?: string } = {},
): Promise<GradingExemplar[]> {
  const dir = exemplarsDir();
  const n = perGrade();

  if (cache && cache.perGrade === n && cache.dir === dir && !opts.exclude) {
    return cache.exemplars;
  }

  const manifest = readManifest(dir);
  if (!manifest || !Array.isArray(manifest.cards)) return [];

  const notes = manifest.visibleConditionNotes ?? {};
  const selected = readSelectedConditionConfig(dir);
  const perGradeSelected = selected?.suggest_condition?.perGrade;
  const byFile = new Map(manifest.cards.map((c) => [c.file, c]));

  const exemplars: GradingExemplar[] = [];
  for (const grade of GRADES) {
    let picked: GradingManifestCard[];
    if (perGradeSelected && perGradeSelected[grade]) {
      // Use the job-chosen files for this grade (in order, up to n, exclude applied).
      picked = perGradeSelected[grade]!
        .filter((f) => f !== opts.exclude)
        .slice(0, n)
        .map((f) => byFile.get(f))
        .filter((c): c is GradingManifestCard => Boolean(c));
    } else {
      // Fallback: origin=grading (or legacy untagged) cards, first n.
      picked = manifest.cards
        .filter((c) => c.condition === grade)
        .filter((c) => c.origin === "grading" || c.origin === undefined)
        .filter((c) => c.file !== opts.exclude)
        .slice(0, n);
    }
    for (const c of picked) {
      const key = c.file.replace(/\.[^.]+$/, "");
      const dataUrl = await toThumbDataUrl(join(dir, c.file));
      if (!dataUrl) continue;
      exemplars.push({
        grade,
        file: c.file,
        dataUrl,
        note: notes[key] ?? "",
      });
    }
  }

  if (!opts.exclude) {
    cache = { perGrade: n, dir, exemplars };
  }
  return exemplars;
}

export function clearGradingExemplarCache(): void {
  cache = null;
}

/** Human-readable per-grade rubric derived from the manifest notes (text-only fallback). */
export function getGradingRubricText(): string {
  const dir = exemplarsDir();
  const manifest = readManifest(dir);
  if (!manifest || !manifest.visibleConditionNotes) return "";
  const notes = manifest.visibleConditionNotes;
  const lines: string[] = [];
  for (const grade of GRADES) {
    const sample = Object.entries(notes)
      .filter(([k]) => k.startsWith(grade))
      .map(([, v]) => v)
      .slice(0, 2);
    if (sample.length === 0) continue;
    lines.push(`- ${grade}: ${sample.join(" / ")}`);
  }
  return lines.join("\n");
}
