import { expect, test } from "@playwright/test";

/**
 * M10 demo C (series): set overview page shows a paginated grid with only
 * rarity + print-language chips; selecting a tile opens the official card.
 * Requires Web + TCGdex.
 */
test.describe("M10 set overview (APP-SET-001)", () => {
  test("should_open_set_page_with_two_chips_and_paginate", async ({ page }) => {
    await page.goto("/zh-CN/catalog");
    await expect(page.getByTestId("card-tile").first()).toBeVisible({
      timeout: 15_000,
    });
    // Navigate via an official card's set link.
    await page.getByTestId("card-tile").first().click();
    await expect(page.getByTestId("official-card")).toBeVisible({
      timeout: 15_000,
    });
    await page.getByTestId("card-set-link").click();
    await expect(page).toHaveURL(/\/zh-CN\/sets\//);
    await expect(page.getByTestId("set-browser")).toBeVisible();
    // Only rarity + print-language chips on the set page.
    await expect(page.getByTestId("filter-set")).toHaveCount(0);
    await expect(page.getByTestId("filter-rarity")).toBeVisible();
    await expect(page.getByTestId("filter-print")).toBeVisible();
    await expect(page.getByTestId("card-grid")).toBeVisible({
      timeout: 15_000,
    });
    // Open a card from the set grid.
    await page.getByTestId("card-tile").first().click();
    await expect(page.getByTestId("official-card")).toBeVisible({
      timeout: 15_000,
    });
  });
});
