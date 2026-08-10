import { expect, test } from "@playwright/test";

/**
 * M10 demo A: opening an official card fires an async RAG prefetch that does
 * not block the card detail response. The browser only sees the Web BFF
 * response; the prefetch is server-to-server (Web -> poke-rag), so this E2E
 * asserts the user-visible contract: the card renders promptly after the
 * TCGdex fetch, without waiting on vector search. The cache-hit behavior is
 * covered by apps/rag/src/retrieve.test.ts and the M10 smoke script.
 */
test.describe("M10 RAG prefetch (non-blocking browse)", () => {
  test("should_open_official_card_without_waiting_on_rag", async ({ page }) => {
    await page.goto("/zh-CN/catalog");
    await expect(page.getByTestId("card-tile").first()).toBeVisible({
      timeout: 15_000,
    });
    await page.getByTestId("card-tile").first().click();
    await expect(page.getByTestId("official-card")).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.getByTestId("card-price")).toBeVisible();
    await page.getByTestId("card-close").click();
    await expect(page.getByTestId("official-card")).toHaveCount(0);
  });
});
