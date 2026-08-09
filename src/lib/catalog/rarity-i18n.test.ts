import { describe, expect, it } from "vitest";
import {
  rarityDisplayLabel,
  rarityMessageKey,
  setListLangForUiLocale,
} from "./rarity-i18n";

describe("rarity-i18n", () => {
  it("should_map_known_tcgdex_rarity_to_message_key", () => {
    expect(rarityMessageKey("Rare Holo")).toBe("rarityRareHolo");
    expect(rarityMessageKey("Common")).toBe("rarityCommon");
  });

  it("should_return_null_for_unknown_rarity", () => {
    expect(rarityMessageKey("Mythical")).toBeNull();
  });

  it("should_localize_known_rarity_via_translator", () => {
    const t = (key: string) => (key === "rarityRareHolo" ? "全息稀有" : key);
    expect(rarityDisplayLabel("Rare Holo", t)).toBe("全息稀有");
    expect(rarityDisplayLabel("Mythical", t)).toBe("Mythical");
  });

  it("should_pick_set_list_lang_from_ui_locale", () => {
    expect(setListLangForUiLocale("zh-CN")).toBe("zh-tw");
    expect(setListLangForUiLocale("ja")).toBe("ja");
    expect(setListLangForUiLocale("en")).toBe("en");
  });
});
