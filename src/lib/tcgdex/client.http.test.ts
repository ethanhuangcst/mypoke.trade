import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const fetchMock = vi.fn();

describe("tcgdex client HTTP", () => {
  beforeEach(() => {
    vi.resetModules();
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
    process.env.TCGDEX_BASE_URL = "https://api.tcgdex.net/v2";
  });

  afterEach(() => {
    vi.unstubAllGlobals();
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
});
