import { describe, expect, it } from "vitest";
import {
  groundTranslatedFields,
  localizeSpeciesDisplayName,
} from "./localize-species-name";

describe("localizeSpeciesDisplayName", () => {
  it("should_map_surskit_to_official_zh_hans", () => {
    expect(localizeSpeciesDisplayName("Surskit", "zh-CN")).toBe("溜溜糖球");
  });

  it("should_map_mantyke_to_official_zh_hans", () => {
    expect(localizeSpeciesDisplayName("Mantyke", "zh-CN")).toBe("小球飞鱼");
  });

  it("should_map_surskit_to_japanese", () => {
    expect(localizeSpeciesDisplayName("Surskit", "ja")).toBe("アメタマ");
  });

  it("should_keep_suffix_after_species_token", () => {
    expect(localizeSpeciesDisplayName("Charizard ex", "zh-CN")).toBe(
      "喷火龙 ex",
    );
  });

  it("should_return_null_for_trainer_card_names", () => {
    expect(
      localizeSpeciesDisplayName("Professor's Research", "zh-CN"),
    ).toBeNull();
  });
});

describe("groundTranslatedFields", () => {
  it("should_override_hallucinated_species_name_with_pokeapi_zh", () => {
    const out = groundTranslatedFields(
      {
        name: "Surskit",
        description: "It secretes syrup.",
        setName: "Paradox Rift",
      },
      {
        name: "小球飞鱼",
        description: "它从头部顶端分泌出糖浆。",
        setName: "悖论裂隙",
      },
      "zh-CN",
    );
    expect(out.name).toBe("溜溜糖球");
    expect(out.name).not.toContain("/");
    expect(out.description).toBe("它从头部顶端分泌出糖浆。");
    expect(out.setName).toBe("悖论裂隙");
  });

  it("should_not_change_name_when_no_species_match", () => {
    const out = groundTranslatedFields(
      { name: "Professor's Research" },
      { name: "博士的研究报告" },
      "zh-CN",
    );
    expect(out.name).toBe("博士的研究报告");
  });
});
