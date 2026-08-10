import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import en from "../../../messages/en.json";
import { OfficialCard } from "./OfficialCard";

vi.mock("@/i18n/navigation", () => ({
  usePathname: () => "/en/catalog",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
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

const cardDto = {
  id: "base1-4",
  name: "Charizard",
  localId: "4",
  setId: "base1",
  setName: "Base Set",
  imageUrl: "https://assets.tcgdex.net/en/base/base1/4/high.webp",
  rarity: "Rare Holo",
  priceUsd: 412,
  priceSource: "tcgdex",
  priceUpdatedAt: "2026-08-07T00:00:00.000Z",
  printLanguage: "en",
  description: "Spits fire.",
  hp: 120,
  types: ["Fire"],
  setCardCountOfficial: 102,
};

beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo) => {
      const url = String(input);
      if (url.includes("/api/cards/")) {
        return Response.json(cardDto);
      }
      return new Response(null, { status: 404 });
    }),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function renderCard() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <NextIntlClientProvider locale="en" messages={en}>
      <QueryClientProvider client={client}>
        <OfficialCard cardId="base1-4" />
      </QueryClientProvider>
    </NextIntlClientProvider>,
  );
}

describe("OfficialCard DQ (APP-DQ-001)", () => {
  it("should_render_price_source_label_next_to_price", async () => {
    renderCard();
    await waitFor(() => expect(screen.getByTestId("card-price")).toBeTruthy());
    expect(screen.getByTestId("card-price-source").textContent).toContain(
      "TCGdex",
    );
  });

  it("should_use_modal_close_glyph_not_text_button", async () => {
    renderCard();
    await waitFor(() => expect(screen.getByTestId("card-close")).toBeTruthy());
    const close = screen.getByTestId("card-close");
    expect(close.className).toContain("modal-close");
    expect(close.textContent).toBe("×");
    expect(close.getAttribute("aria-label")).toBeTruthy();
  });

  it("should_render_price_updated_timestamp", async () => {
    renderCard();
    await waitFor(() => expect(screen.getByTestId("card-updated")).toBeTruthy());
    expect(screen.getByTestId("card-updated").textContent).toContain(
      "8/7/2026",
    );
  });

  it("should_link_set_name_to_set_page", async () => {
    renderCard();
    await waitFor(() => expect(screen.getByTestId("card-set-link")).toBeTruthy());
    expect(screen.getByTestId("card-set-link").getAttribute("href")).toBe(
      "/sets/base1",
    );
  });
});
