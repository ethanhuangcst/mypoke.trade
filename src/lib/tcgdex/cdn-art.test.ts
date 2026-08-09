import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cacheClear } from "./cache";
import { keepBriefsWithRealArt } from "./cdn-art";

const fetchMock = vi.fn();

beforeEach(() => {
  cacheClear();
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  cacheClear();
});

describe("keepBriefsWithRealArt", () => {
  it("should_keep_brief_when_api_provides_image_without_cdn_check", async () => {
    const kept = await keepBriefsWithRealArt(
      [
        {
          id: "base1-4",
          localId: "4",
          name: "Charizard",
          image: "https://assets.tcgdex.net/en/base/base1/4",
        },
      ],
      "en",
      24,
    );
    expect(kept).toHaveLength(1);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("should_drop_artless_unown_when_cdn_404", async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 404 });
    const kept = await keepBriefsWithRealArt(
      [
        { id: "exu-!", localId: "!", name: "Unown" },
        { id: "exu-%3F", localId: "%3F", name: "Unown" },
        {
          id: "basep-1",
          localId: "1",
          name: "Pikachu",
          image: "https://assets.tcgdex.net/en/base/basep/1",
        },
      ],
      "en",
      24,
    );
    expect(kept.map((b) => b.id)).toEqual(["basep-1"]);
    expect(fetchMock).toHaveBeenCalled();
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain(
      "assets.tcgdex.net/en/exu/exu",
    );
  });

  it("should_keep_M1S_when_api_omits_image_but_cdn_ok", async () => {
    fetchMock.mockResolvedValue({ ok: true, status: 200 });
    const kept = await keepBriefsWithRealArt(
      [{ id: "M1S-041", localId: "041", name: "キルリア" }],
      "ja",
      24,
    );
    expect(kept).toHaveLength(1);
    expect(kept[0]?.image).toBe("https://assets.tcgdex.net/ja/M/M1S/041");
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain(
      "/ja/M/M1S/041/high.webp",
    );
  });

  it("should_fail_closed_when_cdn_check_throws", async () => {
    fetchMock.mockRejectedValue(new Error("timeout"));
    const kept = await keepBriefsWithRealArt(
      [{ id: "exu-A", localId: "A", name: "Unown" }],
      "en",
      24,
    );
    expect(kept).toHaveLength(0);
  });
});
