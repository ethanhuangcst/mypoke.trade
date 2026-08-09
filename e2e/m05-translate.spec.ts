import { expect, test } from "@playwright/test";

/**
 * Requires Web + Agent + DashScope (`make up`, QWEN_* configured).
 * Asserts zh-CN OfficialCard Phase B replaces English name with Chinese.
 */
test.describe("M05 official card translation", () => {
  test("should_show_chinese_title_for_english_print_on_zhCN", async ({
    page,
  }) => {
    await page.goto("/zh-CN/cards/base1-4");
    await expect(page.getByTestId("official-card")).toBeVisible({
      timeout: 20_000,
    });
    // Phase A may briefly show English; Phase B must land Chinese.
    await expect(page.getByTestId("card-title")).toHaveText(/[\u4e00-\u9fff]/, {
      timeout: 60_000,
    });
    await expect(page.getByTestId("card-translate-error")).toHaveCount(0);
  });

  test("should_keep_english_title_on_en_locale", async ({ page }) => {
    await page.goto("/en/cards/base1-4");
    await expect(page.getByTestId("official-card")).toBeVisible({
      timeout: 20_000,
    });
    await expect(page.getByTestId("card-title")).toContainText(/Charizard/i);
    await expect(page.getByTestId("card-translating")).toHaveCount(0);
  });
});
