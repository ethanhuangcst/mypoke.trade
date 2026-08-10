import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import en from "../../../messages/en.json";
import zh from "../../../messages/zh-CN.json";
import { CardGrid } from "./CardGrid";
import type { CardListItemDto } from "@/lib/tcgdex/types";

vi.mock("@/i18n/navigation", () => ({
  usePathname: () => "/catalog",
  Link: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: React.ReactNode;
    className?: string;
    "data-testid"?: string;
    "data-card-id"?: string;
    onClick?: () => void;
  }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

const authState = vi.hoisted(() => ({
  user: null as null | { id: string },
}));

vi.mock("@/components/providers/AuthProvider", () => ({
  useAuth: () => ({ user: authState.user, loading: false }),
}));

afterEach(() => {
  cleanup();
  authState.user = null;
  vi.unstubAllGlobals();
});

const sample: CardListItemDto = {
  id: "col1-25",
  name: "Clefable",
  localId: "25",
  setName: "Call of Legends",
  setCardCountOfficial: 102,
  imageUrl: "https://assets.tcgdex.net/en/col/col1/25/high.webp",
  priceUsd: 18.5,
  printLanguage: "en",
};

function renderGrid(
  items: CardListItemDto[] = [sample],
  locale: "en" | "zh-CN" = "en",
) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const messages = locale === "zh-CN" ? zh : en;
  return render(
    <QueryClientProvider client={client}>
      <NextIntlClientProvider locale={locale} messages={messages}>
        <CardGrid items={items} />
      </NextIntlClientProvider>
    </QueryClientProvider>,
  );
}

describe("CardGrid", () => {
  it("should_render_four_text_lines_via_i18n_when_card_complete", () => {
    renderGrid();
    expect(screen.getByTestId("card-tile-name").textContent).toBe("Clefable");
    expect(screen.getByTestId("card-tile-set").textContent).toBe(
      "Set: Call of Legends",
    );
    expect(screen.getByTestId("card-tile-number").textContent).toBe(
      "No.: 25/102",
    );
    expect(screen.getByTestId("card-tile-price").textContent).toBe("USD 18.50");
  });

  it("should_use_em_dash_set_and_local_id_only_when_enrichment_missing", () => {
    renderGrid([
      {
        id: "base1-4",
        name: "Charizard",
        localId: "4",
        priceUsd: null,
        printLanguage: "en",
      },
    ]);
    expect(screen.getByTestId("card-tile-set").textContent).toBe("Set: —");
    expect(screen.getByTestId("card-tile-number").textContent).toBe("No.: 4");
    // Null TCGdex price may show Estimating… while AI fill runs (APP-PRICE-001).
    expect(screen.getByTestId("card-tile-price").textContent).toMatch(
      /^USD —/,
    );
  });

  it("should_hide_status_tags_when_guest", () => {
    authState.user = null;
    renderGrid();
    expect(screen.queryByTestId("card-badges")).toBeNull();
  });

  it("should_show_three_status_tag_slots_when_signed_in", async () => {
    authState.user = { id: "u1" };
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({
          badges: {
            "col1-25": {
              owned: true,
              previouslyOwned: false,
              wanted: true,
            },
          },
        }),
      ),
    );
    renderGrid([sample], "zh-CN");
    await waitFor(() =>
      expect(screen.getByTestId("badge-owned").getAttribute("data-on")).toBe(
        "true",
      ),
    );
    expect(screen.getByTestId("badge-previous").getAttribute("data-on")).toBe(
      "false",
    );
    expect(screen.getByTestId("badge-want").getAttribute("data-on")).toBe(
      "true",
    );
    expect(screen.getByTestId("badge-owned").textContent).toContain("已有");
    expect(screen.getByTestId("badge-previous").textContent).toContain("有过");
    expect(screen.getByTestId("badge-want").textContent).toContain("想要");
  });
});
