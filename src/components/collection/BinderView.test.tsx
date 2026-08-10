import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, fireEvent } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import zh from "../../../messages/zh-CN.json";
import { BinderView } from "./BinderView";

const replace = vi.fn();

vi.mock("@/i18n/navigation", () => ({
  useRouter: () => ({ replace }),
  usePathname: () => "/zh-CN/binder",
  Link: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: React.ReactNode;
    [key: string]: unknown;
  }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
}));

function ownedItem(id: string, cardId: string, valuation?: number) {
  return {
    id,
    userId: "u1",
    tcgdexCardId: cardId,
    status: "owned",
    conditionCode: "NM",
    customImageUrl: null,
    leaveReasonCode: null,
    leaveNote: null,
    createdAt: "2026-08-01T00:00:00.000Z",
    updatedAt: "2026-08-01T00:00:00.000Z",
    card: {
      id: cardId,
      name: cardId === "base1-4" ? "Charizard" : "Other",
      localId: "4",
      setId: "base1",
      setName: "Base Set",
      imageUrl: "https://example.com/x.webp",
      rarity: "Rare Holo",
      priceUsd: 412,
      printLanguage: "en",
    },
    ...(valuation != null
      ? {
          valuation: {
            amountUsd: valuation,
            currency: "USD",
            status: "ok",
            createdAt: "2026-08-01T00:00:00.000Z",
          },
        }
      : {}),
  };
}

beforeEach(() => {
  replace.mockReset();
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo) => {
      const url = String(input);
      if (url.includes("/api/me/copies")) {
        const items = [
          ownedItem("copy-1", "base1-4", 42.5),
          ownedItem("copy-2", "base1-7"), // unvalued
          ownedItem("copy-3", "base1-9", 7.5),
        ];
        return Response.json({
          items,
          page: 1,
          pageSize: 48,
          hasMore: false,
          officialTotalUsd: 412 * 3,
          pricedCount: 3,
          unpricedCount: 0,
          valuationTotalUsd: 50,
          valuedCount: 2,
          unvaluedCount: 1,
        });
      }
      if (url.includes("/api/filters/meta")) {
        return Response.json({
          sets: [{ id: "base1", name: "Base Set" }],
          rarities: [{ id: "Rare Holo", labelKey: "filter.rarityRareHolo" }],
          printLanguages: [],
        });
      }
      return new Response(null, { status: 404 });
    }),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function renderBinder() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <NextIntlClientProvider locale="zh-CN" messages={zh}>
      <QueryClientProvider client={client}>
        <BinderView />
      </QueryClientProvider>
    </NextIntlClientProvider>,
  );
}

describe("BinderView valuation total (M10)", () => {
  it("should_show_valuation_total_label_for_owned_tab", async () => {
    renderBinder();
    await waitFor(() =>
      expect(screen.getByTestId("binder-grid")).toBeTruthy(),
    );
    expect(screen.getByTestId("binder-value-bar").textContent).toContain(
      "AI 估值合计",
    );
  });

  it("should_sum_valuations_in_total_bar", async () => {
    renderBinder();
    await waitFor(() =>
      expect(screen.getByTestId("binder-grid")).toBeTruthy(),
    );
    const total = screen.getByTestId("binder-total");
    // 42.5 + 7.5 = 50
    expect(total.textContent).toContain("USD 50.00");
  });

  it("should_show_valuation_on_tile_and_unavailable_hint_on_unvalued", async () => {
    renderBinder();
    await waitFor(() =>
      expect(screen.getByTestId("binder-grid")).toBeTruthy(),
    );
    const tiles = screen.getAllByTestId("binder-tile");
    expect(tiles).toHaveLength(3);
    const valuationTiles = screen.getAllByTestId("binder-tile-valuation");
    expect(valuationTiles).toHaveLength(2);
    const priceTiles = screen.getAllByTestId("binder-tile-price");
    expect(priceTiles).toHaveLength(1);
    expect(priceTiles[0].textContent).toContain("暂无估值");
  });

  it("should_load_more_pages_and_preserve_existing_tiles", async () => {
    // Override the global fetch stub for this test to paginate.
    let page = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo) => {
        const url = String(input);
        if (url.includes("/api/me/copies")) {
          page += 1;
          const items =
            page === 1
              ? Array.from({ length: 24 }, (_, i) =>
                  ownedItem(`copy-${i + 1}`, `base1-${i + 1}`, 10),
                )
              : Array.from({ length: 6 }, (_, i) =>
                  ownedItem(`copy-${24 + i + 1}`, `base1-${24 + i + 1}`, 10),
                );
          return Response.json({
            items,
            page,
            pageSize: 24,
            hasMore: page === 1,
            officialTotalUsd: 30 * 10,
            pricedCount: 30,
            unpricedCount: 0,
            valuationTotalUsd: 30 * 10,
            valuedCount: 30,
            unvaluedCount: 0,
          });
        }
        if (url.includes("/api/filters/meta")) {
          return Response.json({
            sets: [{ id: "base1", name: "Base Set" }],
            rarities: [{ id: "Rare Holo", labelKey: "filter.rarityRareHolo" }],
            printLanguages: [],
          });
        }
        return new Response(null, { status: 404 });
      }),
    );

    renderBinder();
    await waitFor(() =>
      expect(screen.getAllByTestId("binder-tile").length).toBe(24),
    );
    fireEvent.click(screen.getByTestId("load-more"));
    await waitFor(() =>
      expect(screen.getAllByTestId("binder-tile").length).toBe(30),
    );
  });
});
