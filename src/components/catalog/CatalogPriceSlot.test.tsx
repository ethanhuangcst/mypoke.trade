import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import en from "../../../messages/en.json";
import { CatalogPriceSlot } from "./CatalogPriceSlot";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function renderSlot(props: {
  priceUsd: number | null;
  priceSource?: "tcgdex" | "ai";
  sourceStyle?: "inline" | "mark";
}) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <NextIntlClientProvider locale="en" messages={en}>
      <QueryClientProvider client={client}>
        <CatalogPriceSlot cardId="promo-1" {...props} />
      </QueryClientProvider>
    </NextIntlClientProvider>,
  );
}

describe("CatalogPriceSlot", () => {
  it("should_show_tcgdex_source_without_calling_estimate", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    renderSlot({ priceUsd: 12.5, priceSource: "tcgdex", sourceStyle: "mark" });
    expect(screen.getByTestId("card-price").textContent).toContain("12.50");
    expect(screen.getByTestId("card-price-source").textContent).toContain(
      "TCGdex",
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("should_fill_ai_price_with_navy_mark_when_listing_absent", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({
          ok: true,
          value_usd: 3.25,
          priceSource: "ai",
          disclaimer_key: "agent.disclaimer.listing_estimate",
        }),
      ),
    );
    renderSlot({ priceUsd: null, sourceStyle: "mark" });
    await waitFor(() => {
      expect(screen.getByTestId("card-price").textContent).toContain("3.25");
    });
    expect(screen.getByTestId("card-price-source").textContent).toBe("AI");
    expect(screen.getByTestId("card-price-source").className).toContain(
      "card-panel-price-ai-mark",
    );
    expect(screen.getByTestId("card-price-source").getAttribute("title")).toContain(
      "not a listing",
    );
  });

  it("should_use_compact_ai_mark_when_sourceStyle_mark", async () => {
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    render(
      <NextIntlClientProvider locale="en" messages={en}>
        <QueryClientProvider client={client}>
          <CatalogPriceSlot
            cardId="promo-1"
            priceUsd={8.5}
            priceSource="ai"
            sourceStyle="mark"
          />
        </QueryClientProvider>
      </NextIntlClientProvider>,
    );
    expect(screen.getByTestId("card-price").textContent).toContain("8.50");
    expect(screen.getByTestId("card-price-source").textContent).toBe("AI");
    expect(screen.getByTestId("card-price-source").className).toContain(
      "card-panel-price-ai-mark",
    );
  });

  it("should_keep_placeholder_and_retry_when_estimate_fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json(
          {
            ok: false,
            error_code: "LLM_FAILED",
            message_key: "error.agent.estimate_listing_failed",
          },
          { status: 502 },
        ),
      ),
    );
    renderSlot({ priceUsd: null });
    await waitFor(() => {
      expect(screen.getByTestId("card-price-retry")).toBeTruthy();
    });
    expect(screen.getByTestId("card-price").textContent).toContain("USD —");
  });

  it("should_use_listing_usd_when_agent_reports_LISTING_EXISTS", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json(
          {
            ok: false,
            error_code: "LISTING_EXISTS",
            listing_usd: 44,
            priceSource: "tcgdex",
          },
          { status: 409 },
        ),
      ),
    );
    renderSlot({ priceUsd: null, sourceStyle: "mark" });
    await waitFor(() => {
      expect(screen.getByTestId("card-price").textContent).toContain("44.00");
    });
    expect(screen.getByTestId("card-price-source").textContent).toContain(
      "TCGdex",
    );
    expect(screen.queryByTestId("card-price-retry")).toBeNull();
  });

  it("should_show_inline_ai_source_label_when_sourceStyle_inline", async () => {
    renderSlot({ priceUsd: 2, priceSource: "ai", sourceStyle: "inline" });
    expect(screen.getByTestId("card-price-source").textContent).toMatch(/AI/);
    expect(screen.getByTestId("card-price-source").className).not.toContain(
      "card-panel-price-ai-mark",
    );
  });
});
