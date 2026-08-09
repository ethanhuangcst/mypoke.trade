import { rm } from "node:fs/promises";
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  clearImageSearchExemplarCache,
  getImageSearchExemplars,
} from "./image-search-exemplars";

async function tinyJpeg(path: string): Promise<void> {
  await sharp({
    create: { width: 24, height: 24, channels: 3, background: { r: 200, g: 200, b: 200 } },
  })
    .jpeg()
    .toFile(path);
}

describe("image-search-exemplars loader", () => {
  const prevDir = process.env.IMAGE_SEARCH_EXEMPLARS_DIR;

  beforeEach(() => {
    clearImageSearchExemplarCache();
    delete process.env.IMAGE_SEARCH_EXEMPLARS_DIR;
  });

  afterEach(() => {
    clearImageSearchExemplarCache();
    if (prevDir === undefined) delete process.env.IMAGE_SEARCH_EXEMPLARS_DIR;
    else process.env.IMAGE_SEARCH_EXEMPLARS_DIR = prevDir;
  });

  it("should_return_empty_when_selected_config_absent", async () => {
    const dir = await mkdtemp(join(tmpdir(), "ise-no-config-"));
    process.env.IMAGE_SEARCH_EXEMPLARS_DIR = dir;
    clearImageSearchExemplarCache();
    const exemplars = await getImageSearchExemplars();
    expect(exemplars).toEqual([]);
    await rm(dir, { recursive: true, force: true });
  });

  it("should_return_empty_when_image_search_section_absent", async () => {
    const dir = await mkdtemp(join(tmpdir(), "ise-no-section-"));
    await writeFile(
      join(dir, "selected-exemplars.json"),
      JSON.stringify({ suggest_condition: {} }),
    );
    process.env.IMAGE_SEARCH_EXEMPLARS_DIR = dir;
    clearImageSearchExemplarCache();
    const exemplars = await getImageSearchExemplars();
    expect(exemplars).toEqual([]);
    await rm(dir, { recursive: true, force: true });
  });

  it("should_load_listed_files_with_gold_clues", async () => {
    const dir = await mkdtemp(join(tmpdir(), "ise-load-"));
    await tinyJpeg(join(dir, "NM-004.jpg"));
    await tinyJpeg(join(dir, "LP-012.jpg"));
    await writeFile(
      join(dir, "selected-exemplars.json"),
      JSON.stringify({ image_search: { files: ["NM-004.jpg", "LP-012.jpg"] } }),
    );
    await writeFile(
      join(dir, "exemplars-clue-gold.json"),
      JSON.stringify({
        entries: [
          { file: "NM-004.jpg", name: "ピカチュウ", localId: "025/063", setHint: "SV4a", printLanguage: "ja", tcgdexCardId: "ja.SV4a-025" },
          { file: "LP-012.jpg", name: "Xatu", localId: "079", setHint: "SV4a", printLanguage: "ja", tcgdexCardId: "ja.SV4a-079" },
        ],
      }),
    );
    process.env.IMAGE_SEARCH_EXEMPLARS_DIR = dir;
    clearImageSearchExemplarCache();
    const exemplars = await getImageSearchExemplars();
    expect(exemplars.length).toBe(2);
    expect(exemplars.map((e) => e.file).sort()).toEqual(["LP-012.jpg", "NM-004.jpg"]);
    for (const e of exemplars) {
      expect(e.dataUrl.startsWith("data:image/jpeg;base64,")).toBe(true);
      expect(e.clues.name).toBeTruthy();
      expect(e.clues.confidence).toBe(1);
    }
    await rm(dir, { recursive: true, force: true });
  });

  it("should_support_map_shaped_clue_gold", async () => {
    const dir = await mkdtemp(join(tmpdir(), "ise-map-"));
    await tinyJpeg(join(dir, "DMG-001.jpg"));
    await writeFile(
      join(dir, "selected-exemplars.json"),
      JSON.stringify({ image_search: { files: ["DMG-001.jpg"] } }),
    );
    await writeFile(
      join(dir, "exemplars-clue-gold.json"),
      JSON.stringify({
        "DMG-001.jpg": { name: "Dracaufeu", localId: "004", setHint: null, printLanguage: "fr" },
      }),
    );
    process.env.IMAGE_SEARCH_EXEMPLARS_DIR = dir;
    clearImageSearchExemplarCache();
    const exemplars = await getImageSearchExemplars();
    expect(exemplars.length).toBe(1);
    expect(exemplars[0]!.clues.name).toBe("Dracaufeu");
    expect(exemplars[0]!.clues.setHint).toBeNull();
    await rm(dir, { recursive: true, force: true });
  });

  it("should_exclude_a_file_for_leave_one_out", async () => {
    const dir = await mkdtemp(join(tmpdir(), "ise-exclude-"));
    await tinyJpeg(join(dir, "NM-004.jpg"));
    await tinyJpeg(join(dir, "LP-012.jpg"));
    await writeFile(
      join(dir, "selected-exemplars.json"),
      JSON.stringify({ image_search: { files: ["NM-004.jpg", "LP-012.jpg"] } }),
    );
    await writeFile(
      join(dir, "exemplars-clue-gold.json"),
      JSON.stringify({
        entries: [
          { file: "NM-004.jpg", name: "Pikachu", localId: "025", printLanguage: "ja" },
          { file: "LP-012.jpg", name: "Xatu", localId: "079", printLanguage: "ja" },
        ],
      }),
    );
    process.env.IMAGE_SEARCH_EXEMPLARS_DIR = dir;
    clearImageSearchExemplarCache();
    const exemplars = await getImageSearchExemplars({ exclude: "NM-004.jpg" });
    expect(exemplars.length).toBe(1);
    expect(exemplars[0]!.file).toBe("LP-012.jpg");
    await rm(dir, { recursive: true, force: true });
  });

  it("should_cache_exemplars_across_calls", async () => {
    const dir = await mkdtemp(join(tmpdir(), "ise-cache-"));
    await tinyJpeg(join(dir, "NM-004.jpg"));
    await writeFile(
      join(dir, "selected-exemplars.json"),
      JSON.stringify({ image_search: { files: ["NM-004.jpg"] } }),
    );
    await writeFile(
      join(dir, "exemplars-clue-gold.json"),
      JSON.stringify({ entries: [{ file: "NM-004.jpg", name: "Pikachu", localId: "025", printLanguage: "ja" }] }),
    );
    process.env.IMAGE_SEARCH_EXEMPLARS_DIR = dir;
    clearImageSearchExemplarCache();
    const first = await getImageSearchExemplars();
    const second = await getImageSearchExemplars();
    expect(second.map((e) => e.dataUrl)).toEqual(first.map((e) => e.dataUrl));
    await rm(dir, { recursive: true, force: true });
  });

  it("should_skip_files_without_clue_gold", async () => {
    const dir = await mkdtemp(join(tmpdir(), "ise-skip-gold-"));
    await tinyJpeg(join(dir, "NM-004.jpg"));
    await tinyJpeg(join(dir, "LP-012.jpg"));
    await writeFile(
      join(dir, "selected-exemplars.json"),
      JSON.stringify({ image_search: { files: ["NM-004.jpg", "LP-012.jpg"] } }),
    );
    // Only NM-004 has gold; LP-012 must be skipped
    await writeFile(
      join(dir, "exemplars-clue-gold.json"),
      JSON.stringify({ entries: [{ file: "NM-004.jpg", name: "Pikachu", localId: "025", printLanguage: "ja" }] }),
    );
    process.env.IMAGE_SEARCH_EXEMPLARS_DIR = dir;
    clearImageSearchExemplarCache();
    const exemplars = await getImageSearchExemplars();
    expect(exemplars.length).toBe(1);
    expect(exemplars[0]!.file).toBe("NM-004.jpg");
    await rm(dir, { recursive: true, force: true });
  });

  it("should_skip_missing_photo_files", async () => {
    const dir = await mkdtemp(join(tmpdir(), "ise-skip-photo-"));
    await writeFile(
      join(dir, "selected-exemplars.json"),
      JSON.stringify({ image_search: { files: ["missing.jpg"] } }),
    );
    await writeFile(
      join(dir, "exemplars-clue-gold.json"),
      JSON.stringify({ entries: [{ file: "missing.jpg", name: "Pikachu", localId: "025", printLanguage: "ja" }] }),
    );
    process.env.IMAGE_SEARCH_EXEMPLARS_DIR = dir;
    clearImageSearchExemplarCache();
    const exemplars = await getImageSearchExemplars();
    expect(exemplars).toEqual([]);
    await rm(dir, { recursive: true, force: true });
  });

  it("should_return_empty_when_config_unparseable", async () => {
    const dir = await mkdtemp(join(tmpdir(), "ise-bad-config-"));
    await writeFile(join(dir, "selected-exemplars.json"), "{ not json");
    process.env.IMAGE_SEARCH_EXEMPLARS_DIR = dir;
    clearImageSearchExemplarCache();
    const exemplars = await getImageSearchExemplars();
    expect(exemplars).toEqual([]);
    await rm(dir, { recursive: true, force: true });
  });
});
