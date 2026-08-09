import { describe, expect, it } from "vitest";
import en from "../../../messages/en.json";
import ja from "../../../messages/ja.json";
import zhCN from "../../../messages/zh-CN.json";

function flatten(
  obj: Record<string, unknown>,
  prefix = "",
): string[] {
  const keys: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object" && !Array.isArray(v)) {
      keys.push(...flatten(v as Record<string, unknown>, path));
    } else {
      keys.push(path);
    }
  }
  return keys.sort();
}

describe("i18n message catalogs", () => {
  it("should_have_matching_keys_across_locales", () => {
    const enKeys = flatten(en as Record<string, unknown>);
    const zhKeys = flatten(zhCN as Record<string, unknown>);
    const jaKeys = flatten(ja as Record<string, unknown>);
    expect(zhKeys).toEqual(enKeys);
    expect(jaKeys).toEqual(enKeys);
  });

  it("should_include_catalog_tile_line_keys", () => {
    expect(en.catalog.setLine).toContain("{name}");
    expect(en.catalog.numberLine).toContain("{number}");
    expect(zhCN.catalog.setLine).toMatch(/^系列:/);
    expect(zhCN.catalog.numberLine).toMatch(/^卡号：/);
  });

  it("should_include_card_lightbox_keys", () => {
    expect(en.card.viewLargeImage).toBeTruthy();
    expect(en.card.lightboxLabel).toBeTruthy();
    expect(zhCN.card.close).toBe("关闭");
  });
});
