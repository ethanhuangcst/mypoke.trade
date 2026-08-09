import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import en from "../../../messages/en.json";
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

vi.mock("@/components/providers/AuthProvider", () => ({
  useAuth: () => ({ user: null, loading: false }),
}));

afterEach(() => {
  cleanup();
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

function renderGrid(items: CardListItemDto[] = [sample]) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <NextIntlClientProvider locale="en" messages={en}>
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
    expect(screen.getByTestId("card-tile-price").textContent).toBe("USD —");
  });
});
