import { expect, test } from "@playwright/test";

/**
 * APP-PRICE-001 / APP-DQ-001: official card shows AI marker after estimate
 * when TCGdex price is absent. Uses route mock for deterministic CI.
 */
test.describe("M11 AI listing price", () => {
  test("should_show_ai_source_when_estimate_succeeds", async ({ page }) => {
    await page.route("**/api/cards/**", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          id: "promo-x",
          name: "Promo Card",
          localId: "1",
          setId: "promo",
          setName: "Promo",
          priceUsd: null,
          priceUpdatedAt: null,
          printLanguage: "en",
          description: "A promo without a listing.",
        }),
      });
    });

    await page.route("**/api/agent/estimate-listing", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          ok: true,
          value_usd: 7.5,
          currency: "USD",
          priceSource: "ai",
          disclaimer_key: "agent.disclaimer.listing_estimate",
          summary: "AI reference",
        }),
      });
    });

    await page.goto("/en/cards/promo-x");
    await expect(page.getByTestId("official-card")).toBeVisible();
    await expect(page.getByTestId("card-price")).toContainText("7.50");
    await expect(page.getByTestId("card-price-source")).toContainText(/AI/i);
    await expect(page.getByTestId("card-price-source")).toHaveAttribute(
      "title",
      /listing/i,
    );
  });

  test("should_keep_tcgdex_price_without_ai_marker", async ({ page }) => {
    await page.route("**/api/cards/**", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          id: "base1-4",
          name: "Charizard",
          localId: "4",
          setId: "base1",
          setName: "Base Set",
          priceUsd: 412,
          priceSource: "tcgdex",
          priceUpdatedAt: "2026-08-07T00:00:00.000Z",
          printLanguage: "en",
          description: "Spits fire.",
        }),
      });
    });

    let estimateCalled = false;
    await page.route("**/api/agent/estimate-listing", async (route) => {
      estimateCalled = true;
      await route.abort();
    });

    await page.goto("/en/cards/base1-4");
    await expect(page.getByTestId("card-price")).toContainText("412");
    await expect(page.getByTestId("card-price-source")).toContainText("TCGdex");
    expect(estimateCalled).toBe(false);
  });
});
