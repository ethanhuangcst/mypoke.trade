import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, fireEvent } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import zh from "../../../messages/zh-CN.json";
import { FilterChips } from "./FilterChips";
import { DEFAULT_FILTERS } from "@/lib/catalog/filters";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo) => {
      const url = String(input);
      if (url.includes("/api/filters/meta")) {
        expect(url).toContain("locale=zh-CN");
        return {
          ok: true,
          json: async () => ({
            sets: [{ id: "base1", name: "基本系列" }],
            rarities: [
              { id: "Rare Holo", labelKey: "filter.rarityRareHolo" },
            ],
            printLanguages: [],
          }),
        };
      }
      return { ok: false, json: async () => ({}) };
    }),
  );
});

function renderChips(onChange = vi.fn(), value = DEFAULT_FILTERS, hideSet = false) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <NextIntlClientProvider locale="zh-CN" messages={zh}>
      <QueryClientProvider client={client}>
        <FilterChips value={value} onChange={onChange} hideSet={hideSet} />
      </QueryClientProvider>
    </NextIntlClientProvider>,
  );
}

describe("FilterChips", () => {
  it("should_show_dimension_and_value_inline_with_colon_aria", () => {
    renderChips();
    const setChip = screen.getByTestId("filter-set");
    expect(setChip.getAttribute("aria-label")).toBe("系列：全部");
    expect(screen.getByTestId("filter-print").getAttribute("aria-label")).toBe(
      "印刷语言：英文版",
    );
    expect(setChip.querySelector(".chip-dim")?.textContent).toBe("系列");
    expect(setChip.querySelector(".chip-val")?.textContent).toBe("全部");
  });

  it("should_render_conditions_divider", () => {
    renderChips();
    expect(screen.getByText("筛选条件")).toBeTruthy();
  });

  it("should_hide_set_chip_when_hideSet_true", () => {
    renderChips(vi.fn(), DEFAULT_FILTERS, true);
    expect(screen.queryByTestId("filter-set")).toBeNull();
    expect(screen.getByTestId("filter-rarity")).toBeTruthy();
    expect(screen.getByTestId("filter-print")).toBeTruthy();
  });

  it("should_update_print_lang_when_option_chosen", async () => {
    const onChange = vi.fn();
    renderChips(onChange);
    fireEvent.click(screen.getByTestId("filter-print"));
    await waitFor(() => {
      expect(screen.getByRole("listbox")).toBeTruthy();
    });
    fireEvent.click(screen.getByRole("button", { name: "日语版" }));
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ printLang: "ja" }),
    );
  });

  it("should_show_localized_set_and_rarity_options", async () => {
    const onChange = vi.fn();
    renderChips(onChange, { ...DEFAULT_FILTERS, rarity: "Rare Holo" });
    await waitFor(() => {
      expect(
        screen.getByTestId("filter-rarity").getAttribute("aria-label"),
      ).toBe("稀有度：全息稀有");
    });

    fireEvent.click(screen.getByTestId("filter-set"));
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "基本系列" })).toBeTruthy();
    });
    fireEvent.click(screen.getByRole("button", { name: "基本系列" }));
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ set: "base1" }),
    );

    fireEvent.click(screen.getByTestId("filter-rarity"));
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "全息稀有" })).toBeTruthy();
    });
  });
});
