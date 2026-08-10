import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import zh from "../../../messages/zh-CN.json";
import { SetBrowser } from "./SetBrowser";

vi.mock("@/i18n/navigation", () => ({
  usePathname: () => "/zh-CN/sets/base1",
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

vi.mock("@/components/providers/AuthProvider", () => ({
  useAuth: () => ({ user: null }),
}));

function makeCard(id: string, name: string) {
  return {
    id,
    name,
    localId: id.split("-").pop() ?? id,
    setId: "base1",
    setName: "Base Set",
    imageUrl: "https://example.com/x.webp",
    rarity: "Rare Holo",
    priceUsd: 10,
    printLanguage: "en",
  };
}

beforeEach(() => {
  let page = 0;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo) => {
      const url = String(input);
      if (url.includes("/api/catalog")) {
        page += 1;
        const items =
          page === 1
            ? Array.from({ length: 24 }, (_, i) =>
                makeCard(`base1-${i + 1}`, `Card ${i + 1}`),
              )
            : Array.from({ length: 6 }, (_, i) =>
                makeCard(`base1-${24 + i + 1}`, `Card ${24 + i + 1}`),
              );
        return Response.json({
          items,
          page,
          pageSize: 24,
          hasMore: page === 1,
        });
      }
      if (url.includes("/api/filters/meta")) {
        return Response.json({
          sets: [{ id: "base1", name: "Base Set" }],
          rarities: [{ id: "Rare Holo", labelKey: "filter.rarityRareHolo" }],
          printLanguages: [],
        });
      }
      if (url.includes("/api/me/badges")) {
        return Response.json({ badges: {} });
      }
      return new Response(null, { status: 404 });
    }),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function renderSet() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <NextIntlClientProvider locale="zh-CN" messages={zh}>
      <QueryClientProvider client={client}>
        <SetBrowser setId="base1" setName="Base Set" cardCountOfficial={102} />
      </QueryClientProvider>
    </NextIntlClientProvider>,
  );
}

describe("SetBrowser (APP-SET-001)", () => {
  it("should_render_title_subtitle_and_back_link", async () => {
    renderSet();
    await waitFor(() => expect(screen.getByTestId("set-title")).toBeTruthy());
    expect(screen.getByTestId("set-title").textContent).toBe("Base Set");
    expect(screen.getByTestId("set-back").getAttribute("href")).toBe(
      "/catalog",
    );
    expect(screen.getByTestId("set-subtitle").textContent).toContain("102");
  });

  it("should_hide_set_chip_and_show_only_rarity_and_print_chips", async () => {
    renderSet();
    await waitFor(() => expect(screen.getByTestId("card-grid")).toBeTruthy());
    expect(screen.queryByTestId("filter-set")).toBeNull();
    expect(screen.getByTestId("filter-rarity")).toBeTruthy();
    expect(screen.getByTestId("filter-print")).toBeTruthy();
  });

  it("should_request_catalog_with_fixed_set_and_load_more", async () => {
    renderSet();
    await waitFor(() => expect(screen.getByTestId("card-grid")).toBeTruthy());
    const tiles = screen.getAllByTestId("card-tile");
    expect(tiles).toHaveLength(24);
    expect(screen.getByTestId("load-more")).toBeTruthy();
    fireEvent.click(screen.getByTestId("load-more"));
    await waitFor(() =>
      expect(screen.getAllByTestId("card-tile").length).toBe(30),
    );
  });
});
