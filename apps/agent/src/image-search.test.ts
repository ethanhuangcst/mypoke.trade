import sharp from "sharp";
import { describe, expect, it, vi } from "vitest";
import { runImageSearch } from "./image-search";

async function tinyJpegDataUrl(): Promise<string> {
  const buf = await sharp({
    create: {
      width: 16,
      height: 16,
      channels: 3,
      background: { r: 240, g: 240, b: 255 },
    },
  })
    .jpeg()
    .toBuffer();
  return `data:image/jpeg;base64,${buf.toString("base64")}`;
}

describe("runImageSearch", () => {
  it("should_return_candidates_when_stub_vl_and_search_hit", async () => {
    const image_ref = await tinyJpegDataUrl();
    const result = await runImageSearch(
      { image_ref },
      {
        chatComplete: async () =>
          JSON.stringify({
            name: "ネイティオ",
            localId: "079",
            setHint: "SV4a",
            printLanguage: "ja",
            confidence: 0.9,
            rawText: ["ネイティオ", "079/190"],
          }),
        search: async () => ({
          items: [
            {
              id: "ja.SV4a-079",
              name: "ネイティオ",
              localId: "079",
              setId: "SV4a",
              setName: "シャイニートレジャーex",
              imageUrl: "https://example.com/x.jpg",
              priceUsd: null,
              printLanguage: "ja" as const,
            },
          ],
          page: 1,
          pageSize: 24,
          hasMore: false,
        }),
      },
    );
    expect(result.candidates[0]?.id).toBe("ja.SV4a-079");
    expect(result.clues.printLanguage).toBe("ja");
  });

  it("should_throw_NO_MATCH_when_search_empty", async () => {
    const image_ref = await tinyJpegDataUrl();
    await expect(
      runImageSearch(
        { image_ref },
        {
          chatComplete: async () =>
            JSON.stringify({
              name: "Unknownmon",
              localId: "999",
              printLanguage: "en",
              confidence: 0.5,
            }),
          search: async () => ({
            items: [],
            page: 1,
            pageSize: 24,
            hasMore: false,
          }),
        },
      ),
    ).rejects.toMatchObject({ message: "NO_MATCH" });
  });

  it("should_throw_VISION_FAILED_when_clues_unparseable", async () => {
    const image_ref = await tinyJpegDataUrl();
    await expect(
      runImageSearch(
        { image_ref },
        {
          chatComplete: async () => "not json",
          search: vi.fn(),
        },
      ),
    ).rejects.toMatchObject({ message: "VISION_FAILED" });
  });

  it("should_return_clues_only_when_catalog_search_throws", async () => {
    const image_ref = await tinyJpegDataUrl();
    const result = await runImageSearch(
      { image_ref, locale: "zh-CN" },
      {
        chatComplete: async () =>
          JSON.stringify({
            name: "ネイティオ",
            nameTranslated: "天然鸟",
            localId: "079",
            printLanguage: "ja",
            confidence: 0.9,
          }),
        search: async () => {
          throw new Error("connect timeout");
        },
      },
    );
    expect(result.candidates).toEqual([]);
    expect(result.clues.name).toBe("ネイティオ");
    expect(result.clues.nameTranslated).toBe("天然鸟");
  });
});
