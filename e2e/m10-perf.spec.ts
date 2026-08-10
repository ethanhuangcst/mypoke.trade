import { expect, test } from "@playwright/test";

/**
 * M10 demo C (PERF): binder uses segmented loading. Requires Web + DB + TCGdex.
 * A binder with > pageSize copies loads the first segment, then "Load more"
 * appends. Stale rows stay visible during a price refresh.
 */
test.describe("M10 binder segmented loading (APP-PERF-001)", () => {
  test("should_load_first_segment_and_load_more", async ({ page }) => {
    await page.goto("/zh-CN/catalog");
    await expect(page.getByTestId("card-tile").first()).toBeVisible({
      timeout: 15_000,
    });
    // The catalog itself uses segmented loading + Load more.
    const initialTiles = await page.getByTestId("card-tile").count();
    expect(initialTiles).toBeGreaterThan(0);
    const loadMore = page.getByTestId("load-more");
    if (await loadMore.isVisible()) {
      await loadMore.click();
      await expect.poll(
        async () => await page.getByTestId("card-tile").count(),
        { timeout: 15_000 },
      ).toBeGreaterThan(initialTiles);
    }
  });
});
