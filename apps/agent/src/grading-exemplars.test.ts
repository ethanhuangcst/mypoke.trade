import { rm } from "node:fs/promises";
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  clearGradingExemplarCache,
  getGradingExemplars,
  getGradingRubricText,
} from "./grading-exemplars";

async function tinyJpeg(path: string): Promise<void> {
  await sharp({
    create: { width: 24, height: 24, channels: 3, background: { r: 200, g: 200, b: 200 } },
  })
    .jpeg()
    .toFile(path);
}

// All tests use temp dirs so they stay stable regardless of whether the real
// test-cards/exemplars/ pack has a selected-exemplars.json (written by the
// background training job). Real-pack integration is covered by smoke:grading.
const PACK_FILES = [
  ["NM-004.jpg", "NM"],
  ["NM-005.jpg", "NM"],
  ["LP-012.jpg", "LP"],
  ["LP-013.jpg", "LP"],
  ["MP-001.jpg", "MP"],
  ["MP-002.jpg", "MP"],
  ["HP-001.jpg", "HP"],
  ["HP-002.jpg", "HP"],
  ["DMG-001.jpg", "DMG"],
  ["DMG-002.jpg", "DMG"],
] as const;

async function makePack(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "grading-pack-"));
  for (const [f] of PACK_FILES) await tinyJpeg(join(dir, f));
  const notes: Record<string, string> = {
    "NM-004": "clean full-art",
    "NM-005": "clean bordered",
    "LP-012": "light edge whitening",
    "LP-013": "light holo scratches",
    "MP-001": "heavy whitening",
    "MP-002": "corner fraying",
    "HP-001": "heavy chipping",
    "HP-002": "one crease",
    "DMG-001": "deep crease",
    "DMG-002": "heavy stain",
  };
  await writeFile(
    join(dir, "manifest.json"),
    JSON.stringify({
      cards: PACK_FILES.map(([file, condition]) => ({
        file,
        condition,
        tcgraderGrade: 9,
        tcgraderQuality: "Mint",
        card: "x",
        origin: "grading",
      })),
      visibleConditionNotes: notes,
    }),
  );
  return dir;
}

describe("grading-exemplars loader", () => {
  const prevDir = process.env.GRADING_EXEMPLARS_DIR;
  const prevPerGrade = process.env.GRADING_EXEMPLARS_PER_GRADE;

  beforeEach(() => {
    clearGradingExemplarCache();
    delete process.env.GRADING_EXEMPLARS_DIR;
    delete process.env.GRADING_EXEMPLARS_PER_GRADE;
  });

  afterEach(() => {
    clearGradingExemplarCache();
    if (prevDir === undefined) delete process.env.GRADING_EXEMPLARS_DIR;
    else process.env.GRADING_EXEMPLARS_DIR = prevDir;
    if (prevPerGrade === undefined) delete process.env.GRADING_EXEMPLARS_PER_GRADE;
    else process.env.GRADING_EXEMPLARS_PER_GRADE = prevPerGrade;
  });

  it("should_load_one_exemplar_per_grade_from_pack", async () => {
    const dir = await makePack();
    process.env.GRADING_EXEMPLARS_DIR = dir;
    clearGradingExemplarCache();
    const exemplars = await getGradingExemplars();
    expect(exemplars.length).toBe(5);
    const grades = exemplars.map((e) => e.grade).sort();
    expect(grades).toEqual(["DMG", "HP", "LP", "MP", "NM"]);
    for (const e of exemplars) {
      expect(e.dataUrl.startsWith("data:image/jpeg;base64,")).toBe(true);
      expect(e.note.length).toBeGreaterThan(0);
    }
    await rm(dir, { recursive: true, force: true });
  });

  it("should_cache_exemplars_across_calls", async () => {
    const dir = await makePack();
    process.env.GRADING_EXEMPLARS_DIR = dir;
    clearGradingExemplarCache();
    const first = await getGradingExemplars();
    const second = await getGradingExemplars();
    expect(second.map((e) => e.dataUrl)).toEqual(first.map((e) => e.dataUrl));
    await rm(dir, { recursive: true, force: true });
  });

  it("should_load_two_per_grade_when_env_set", async () => {
    const dir = await makePack();
    process.env.GRADING_EXEMPLARS_DIR = dir;
    process.env.GRADING_EXEMPLARS_PER_GRADE = "2";
    clearGradingExemplarCache();
    const exemplars = await getGradingExemplars();
    expect(exemplars.length).toBe(10);
    await rm(dir, { recursive: true, force: true });
  });

  it("should_exclude_a_file_for_leave_one_out", async () => {
    const dir = await makePack();
    process.env.GRADING_EXEMPLARS_DIR = dir;
    clearGradingExemplarCache();
    const exemplars = await getGradingExemplars({ exclude: "NM-004.jpg" });
    const nm = exemplars.filter((e) => e.grade === "NM");
    expect(nm.length).toBe(1);
    expect(nm[0]!.file).toBe("NM-005.jpg");
    await rm(dir, { recursive: true, force: true });
  });

  it("should_return_empty_when_dir_missing", async () => {
    process.env.GRADING_EXEMPLARS_DIR = join(tmpdir(), "no-such-grading-dir-xyz");
    clearGradingExemplarCache();
    const exemplars = await getGradingExemplars();
    expect(exemplars).toEqual([]);
  });

  it("should_return_empty_when_manifest_unparseable", async () => {
    const dir = await mkdtemp(join(tmpdir(), "grading-bad-"));
    await writeFile(join(dir, "manifest.json"), "{ not json");
    process.env.GRADING_EXEMPLARS_DIR = dir;
    clearGradingExemplarCache();
    const exemplars = await getGradingExemplars();
    expect(exemplars).toEqual([]);
    await rm(dir, { recursive: true, force: true });
  });

  it("should_skip_missing_photo_files", async () => {
    const dir = await mkdtemp(join(tmpdir(), "grading-missing-"));
    await writeFile(
      join(dir, "manifest.json"),
      JSON.stringify({
        cards: [
          { file: "missing.jpg", condition: "NM", tcgraderGrade: 9, tcgraderQuality: "Mint", card: "x" },
        ],
        visibleConditionNotes: { NM: "clean" },
      }),
    );
    process.env.GRADING_EXEMPLARS_DIR = dir;
    clearGradingExemplarCache();
    const exemplars = await getGradingExemplars();
    expect(exemplars).toEqual([]);
    await rm(dir, { recursive: true, force: true });
  });

  it("should_produce_rubric_text_from_manifest_notes", async () => {
    const dir = await makePack();
    process.env.GRADING_EXEMPLARS_DIR = dir;
    clearGradingExemplarCache();
    const text = getGradingRubricText();
    expect(text).toContain("NM:");
    expect(text).toContain("DMG:");
    await rm(dir, { recursive: true, force: true });
  });

  it("should_use_selected_exemplars_config_per_grade_when_present", async () => {
    const dir = await makePack();
    // Job picked NM-005 (not NM-004) as the NM exemplar; first file of each other grade.
    await writeFile(
      join(dir, "selected-exemplars.json"),
      JSON.stringify({
        suggest_condition: {
          perGrade: {
            NM: ["NM-005.jpg"],
            LP: ["LP-012.jpg"],
            MP: ["MP-001.jpg"],
            HP: ["HP-001.jpg"],
            DMG: ["DMG-001.jpg"],
          },
        },
      }),
    );
    process.env.GRADING_EXEMPLARS_DIR = dir;
    clearGradingExemplarCache();
    const exemplars = await getGradingExemplars();
    expect(exemplars.length).toBe(5);
    const nm = exemplars.find((e) => e.grade === "NM");
    expect(nm?.file).toBe("NM-005.jpg");
    await rm(dir, { recursive: true, force: true });
  });

  it("should_ignore_perGrade_env_when_selected_config_present", async () => {
    const dir = await makePack();
    await writeFile(
      join(dir, "selected-exemplars.json"),
      JSON.stringify({
        suggest_condition: {
          perGrade: {
            NM: ["NM-005.jpg"],
            LP: ["LP-012.jpg"],
            MP: ["MP-001.jpg"],
            HP: ["HP-001.jpg"],
            DMG: ["DMG-001.jpg"],
          },
        },
      }),
    );
    process.env.GRADING_EXEMPLARS_DIR = dir;
    process.env.GRADING_EXEMPLARS_PER_GRADE = "2";
    clearGradingExemplarCache();
    const exemplars = await getGradingExemplars();
    // Config is authoritative (1/grade); env=2 does not expand beyond the listed files.
    expect(exemplars.length).toBe(5);
    await rm(dir, { recursive: true, force: true });
  });

  it("should_fall_back_to_origin_grading_when_selected_config_absent", async () => {
    const dir = await makePack();
    process.env.GRADING_EXEMPLARS_DIR = dir;
    clearGradingExemplarCache();
    const exemplars = await getGradingExemplars();
    expect(exemplars.length).toBe(5);
    const grades = exemplars.map((e) => e.grade).sort();
    expect(grades).toEqual(["DMG", "HP", "LP", "MP", "NM"]);
    await rm(dir, { recursive: true, force: true });
  });
});
