import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cacheClear } from "./cache";

const fetchMock = vi.fn();

describe("tcgdex client HTTP", () => {
  beforeEach(() => {
    vi.resetModules();
    fetchMock.mockReset();
    cacheClear();
    vi.stubGlobal("fetch", fetchMock);
    process.env.TCGDEX_BASE_URL = "https://api.tcgdex.net/v2";
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    cacheClear();
  });

  it("should_get_card_from_en_pool_when_bare_id", async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        id: "base1-4",
        localId: "4",
        name: "Charizard",
        image: "https://assets.tcgdex.net/en/base/base1/4",
        set: { id: "base1", name: "Base Set", cardCount: { official: 102 } },
      }),
    });
    const { getCard } = await import("./client");
    const dto = await getCard("base1-4");
    expect(dto.id).toBe("base1-4");
    expect(dto.name).toBe("Charizard");
    expect(dto.printLanguage).toBe("en");
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain("/en/cards/base1-4");
  });

  it("should_get_card_from_ja_pool_when_prefixed_ref", async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        id: "SV2D-017",
        localId: "017",
        name: "ピカチュウ",
        image: "https://assets.tcgdex.net/ja/SV/SV2D/017",
      }),
    });
    const { getCard } = await import("./client");
    const dto = await getCard("ja.SV2D-017");
    expect(dto.id).toBe("ja.SV2D-017");
    expect(dto.printLanguage).toBe("ja");
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain(
      "/ja/cards/SV2D-017",
    );
  });

  it("should_resolve_chinese_query_to_english_name_for_en_search", async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => [
        {
          id: "basep-1",
          localId: "1",
          name: "Pikachu",
          image: "https://assets.tcgdex.net/en/base/basep/1",
        },
      ],
    });
    // enrichListPrices calls getCard per item
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        id: "basep-1",
        localId: "1",
        name: "Pikachu",
        image: "https://assets.tcgdex.net/en/base/basep/1",
      }),
    });
    const { searchCards } = await import("./client");
    const result = await searchCards("皮卡丘", { printLang: "en", pageSize: 1 });
    expect(result.items[0]?.name).toBe("Pikachu");
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain("name=Pikachu");
  });

  it("should_search_ja_pool_with_kana_query", async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => [
        {
          id: "SV2D-017",
          localId: "017",
          name: "ピカチュウ",
          image: "https://assets.tcgdex.net/ja/SV/SV2D/017",
        },
      ],
    });
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        id: "SV2D-017",
        localId: "017",
        name: "ピカチュウ",
        image: "https://assets.tcgdex.net/ja/SV/SV2D/017",
      }),
    });
    const { searchCards } = await import("./client");
    const result = await searchCards("ピカチュウ", {
      printLang: "ja",
      pageSize: 1,
    });
    expect(result.items[0]?.id).toBe("ja.SV2D-017");
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain("/ja/cards?");
  });

  it("should_list_sets_from_en_pool", async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => [
        { id: "base1", name: "Base Set" },
        { id: "base2", name: "Jungle" },
      ],
    });
    const { listSets } = await import("./client");
    const sets = await listSets("en");
    expect(sets.map((s) => s.id)).toEqual(["base1", "base2"]);
  });

  it("should_throw_when_tcgdex_http_fails", async () => {
    fetchMock.mockResolvedValueOnce({ ok: false, status: 503 });
    const { getCard } = await import("./client");
    await expect(getCard("missing")).rejects.toThrow(/TCGdex HTTP 503/);
  });

  it("should_fall_back_to_list_when_search_query_empty", async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => [
        {
          id: "basep-1",
          localId: "1",
          name: "Pikachu",
          image: "https://assets.tcgdex.net/en/base/basep/1",
        },
      ],
    });
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        id: "basep-1",
        localId: "1",
        name: "Pikachu",
        image: "https://assets.tcgdex.net/en/base/basep/1",
      }),
    });
    const { searchCards } = await import("./client");
    const result = await searchCards("   ", { pageSize: 1 });
    expect(result.items).toHaveLength(1);
  });

  it("should_keep_M1S_hit_when_api_omits_image_field", async () => {
    fetchMock.mockImplementation(async (input: RequestInfo, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("assets.tcgdex.net")) {
        expect(init?.method).toBe("HEAD");
        return { ok: true, status: 200 };
      }
      if (url.includes("/cards?") || url.includes("localId=")) {
        return {
          ok: true,
          json: async () => [
            {
              id: "M1S-041",
              localId: "041",
              name: "キルリア",
              // no image — CDN check must pass (ADR-022)
            },
          ],
        };
      }
      return {
        ok: true,
        json: async () => ({
          id: "M1S-041",
          localId: "041",
          name: "キルリア",
          rarity: "Common",
          set: {
            id: "M1S",
            name: "メガシンフォニア",
            cardCount: { official: 63 },
          },
        }),
      };
    });
    const { searchCards } = await import("./client");
    const result = await searchCards("キルリア 041", {
      printLang: "ja",
      pageSize: 24,
    });
    expect(result.items.map((i) => i.id)).toContain("ja.M1S-041");
    expect(result.items[0]?.imageUrl).toContain(
      "assets.tcgdex.net/ja/M/M1S/041",
    );
  });

  it("should_drop_unown_exu_when_cdn_has_no_art", async () => {
    const { cacheClear } = await import("./cache");
    cacheClear();
    fetchMock.mockImplementation(async (input: RequestInfo, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("assets.tcgdex.net") && init?.method === "HEAD") {
        return { ok: false, status: 404 };
      }
      if (url.includes("/en/cards/basep-1")) {
        return {
          ok: true,
          json: async () => ({
            id: "basep-1",
            localId: "1",
            name: "Pikachu",
            image: "https://assets.tcgdex.net/en/base/basep/1",
          }),
        };
      }
      return {
        ok: true,
        json: async () => [
          { id: "exu-!", localId: "!", name: "Unown" },
          { id: "exu-%3F", localId: "%3F", name: "Unown" },
          {
            id: "basep-1",
            localId: "1",
            name: "Pikachu",
            image: "https://assets.tcgdex.net/en/base/basep/1",
          },
        ],
      };
    });
    const { listCards } = await import("./client");
    const result = await listCards({ printLang: "en", pageSize: 24 });
    expect(result.items.map((i) => i.id)).toEqual(["basep-1"]);
    expect(result.items.every((i) => Boolean(i.imageUrl))).toBe(true);
  });

  it("should_drop_set_filter_when_name_localId_empty_under_wrong_set", async () => {
    // M1S-047 ボチ mis-tagged as SV1S by VL → AND under set empty, then soften set
    const emptyList = { ok: true, json: async () => [] };
    const hitList = {
      ok: true,
      json: async () => [
        {
          id: "M1S-047",
          localId: "047",
          name: "ボチ",
          image: "https://assets.tcgdex.net/ja/M/M1S/047",
        },
      ],
    };
    const hitDetail = {
      ok: true,
      json: async () => ({
        id: "M1S-047",
        localId: "047",
        name: "ボチ",
        image: "https://assets.tcgdex.net/ja/M/M1S/047",
        set: {
          id: "M1S",
          name: "メガシンフォニア",
          cardCount: { official: 63 },
        },
      }),
    };
    // attempt1: name+localId+set → []; name-only+set → []
    fetchMock.mockResolvedValueOnce(emptyList);
    fetchMock.mockResolvedValueOnce(emptyList);
    // attempt2 (set=all): name+localId → hit + enrich
    fetchMock.mockResolvedValueOnce(hitList);
    fetchMock.mockResolvedValueOnce(hitDetail);

    const { searchCards } = await import("./client");
    const result = await searchCards("ボチ 047", {
      printLang: "ja",
      set: "SV1S",
      pageSize: 24,
    });
    expect(result.items.map((i) => i.id)).toContain("ja.M1S-047");
    const urls = fetchMock.mock.calls.map((c) => String(c[0]));
    expect(urls.some((u) => u.includes("set=SV1S"))).toBe(true);
    expect(urls.some((u) => u.includes("name=") && !u.includes("set="))).toBe(
      true,
    );
  });

  it("should_fall_back_to_name_only_when_read_number_matches_no_printing", async () => {
    // VL read French Dracaufeu as "41"; no Dracaufeu printing is #41. The
    // precise name+localId match is empty, so relax the number and return
    // name-only matches instead of blanking.
    const emptyList = { ok: true, json: async () => [] };
    const nameOnlyList = {
      ok: true,
      json: async () => [
        {
          id: "base1-4",
          localId: "4",
          name: "Dracaufeu",
          image: "https://assets.tcgdex.net/fr/base/base1/4",
        },
        {
          id: "dp3-3",
          localId: "3",
          name: "Dracaufeu",
          image: "https://assets.tcgdex.net/fr/dp/dp3/3",
        },
      ],
    };
    // name+localId AND → empty; name-only → 2 hits (neither is #41)
    fetchMock.mockResolvedValueOnce(emptyList);
    fetchMock.mockResolvedValueOnce(nameOnlyList);
    const { searchCards } = await import("./client");
    const result = await searchCards("Dracaufeu 41", {
      printLang: "fr",
      pageSize: 24,
    });
    expect(result.items).toHaveLength(2);
    expect(result.items.map((i) => i.name)).toEqual([
      "Dracaufeu",
      "Dracaufeu",
    ]);
  });
});
