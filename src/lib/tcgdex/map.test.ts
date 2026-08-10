import { describe, expect, it } from "vitest";
import {
  displayLocalId,
  formatCollectorNumber,
  formatUsd,
  hasCatalogArt,
  imageUrlFromBase,
  resolveCatalogImage,
  synthesizeCatalogImageBase,
  toDetailDto,
  toListItem,
  withResolvedCatalogImage,
} from "./map";
import type { CardDetail } from "./types";

describe("imageUrlFromBase", () => {
  it("should_append_high_webp_when_base_url", () => {
    expect(imageUrlFromBase("https://assets.tcgdex.net/en/base/base1/4")).toBe(
      "https://assets.tcgdex.net/en/base/base1/4/high.webp",
    );
  });

  it("should_keep_full_url_when_already_has_extension", () => {
    expect(imageUrlFromBase("https://example.com/a.webp")).toBe(
      "https://example.com/a.webp",
    );
  });
});

describe("synthesizeCatalogImageBase", () => {
  it("should_build_ja_M1S_cdn_base_when_api_omits_image", () => {
    expect(synthesizeCatalogImageBase("ja", "M1S-041", "041")).toBe(
      "https://assets.tcgdex.net/ja/M/M1S/041",
    );
    expect(resolveCatalogImage("ja", "M1S-041", "041")).toBe(
      "https://assets.tcgdex.net/ja/M/M1S/041/high.webp",
    );
  });

  it("should_fill_brief_image_for_hasCatalogArt", () => {
    const brief = withResolvedCatalogImage(
      { id: "M1S-041", localId: "041", name: "キルリア" },
      "ja",
    );
    expect(hasCatalogArt(brief)).toBe(true);
    expect(toListItem(brief, "ja").imageUrl).toContain("M1S/041/high.webp");
  });
});

describe("displayLocalId", () => {
  it("should_decode_url_encoded_local_id", () => {
    expect(displayLocalId("%3F")).toBe("?");
    expect(displayLocalId("4")).toBe("4");
  });
});

describe("hasCatalogArt", () => {
  it("should_reject_briefs_without_image", () => {
    expect(hasCatalogArt({ image: undefined })).toBe(false);
    expect(
      hasCatalogArt({ image: "https://assets.tcgdex.net/en/base/base1/4" }),
    ).toBe(true);
  });
});

describe("toListItem", () => {
  it("should_map_brief_card_fields", () => {
    const item = toListItem({
      id: "base1-4",
      localId: "4",
      name: "Charizard",
      image: "https://assets.tcgdex.net/en/base/base1/4",
      rarity: "Rare",
    });
    expect(item.id).toBe("base1-4");
    expect(item.priceUsd).toBeNull();
    expect(item.imageUrl).toContain("high.webp");
  });

  it("should_decode_encoded_local_id_on_list_item", () => {
    const item = toListItem({
      id: "exu-%3F",
      localId: "%3F",
      name: "Unown",
      image: "https://assets.tcgdex.net/en/ex/exu/q",
    });
    expect(item.localId).toBe("?");
  });
});

describe("toDetailDto", () => {
  it("should_pick_tcgplayer_usd_market_price", () => {
    const detail = {
      id: "base1-4",
      localId: "4",
      name: "Charizard",
      description: "Spits fire",
      set: { id: "base1", name: "Base Set", cardCount: { official: 102 } },
      variants_detailed: [
        {
          pricing: {
            tcgplayer: {
              unit: "USD",
              updated: "2026-08-08T08:03:01.524Z",
              holofoil: { marketPrice: 818.65 },
            },
          },
        },
      ],
    } as CardDetail;
    const dto = toDetailDto(detail);
    expect(dto.priceUsd).toBe(818.65);
    expect(dto.priceUpdatedAt).toContain("2026-08-08");
    expect(dto.printLanguage).toBe("en");
    expect(dto.setCardCountOfficial).toBe(102);
    expect(dto.priceSource).toBe("tcgdex");
  });

  it("should_omit_priceSource_when_no_price", () => {
    const detail = {
      id: "base1-4",
      localId: "4",
      name: "Charizard",
      set: { id: "base1", name: "Base Set" },
      variants_detailed: [],
    } as CardDetail;
    const dto = toDetailDto(detail);
    expect(dto.priceUsd).toBeNull();
    expect(dto.priceSource).toBeUndefined();
  });

  it("should_read_top_level_pricing_when_variants_empty", () => {
    const detail = {
      id: "sv1-1",
      localId: "1",
      name: "Sprigatito",
      set: { id: "sv1", name: "Scarlet & Violet" },
      variants_detailed: [],
      pricing: {
        tcgplayer: {
          unit: "USD",
          updated: "2026-08-01T00:00:00.000Z",
          normal: { marketPrice: 0.42 },
        },
      },
    } as CardDetail;
    const dto = toDetailDto(detail);
    expect(dto.priceUsd).toBe(0.42);
    expect(dto.priceSource).toBe("tcgdex");
  });
});

describe("formatCollectorNumber", () => {
  it("should_append_official_count_when_known", () => {
    expect(formatCollectorNumber("25", 102)).toBe("25/102");
  });

  it("should_use_local_id_only_when_count_missing", () => {
    expect(formatCollectorNumber("SWSH066")).toBe("SWSH066");
    expect(formatCollectorNumber("4", null)).toBe("4");
    expect(formatCollectorNumber("4", 0)).toBe("4");
  });
});

describe("formatUsd", () => {
  it("should_format_two_decimals", () => {
    expect(formatUsd(18.5)).toBe("18.50");
    expect(formatUsd(null)).toBeNull();
  });
});
