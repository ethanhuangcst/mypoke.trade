import { expect, test } from "@playwright/test";

/**
 * Requires Web + Agent + DashScope (`make up`, QWEN_* configured).
 * Asserts zh-CN OfficialCard Phase B shows `{printName}/{translatedName}`.
 */
test.describe("M05 official card translation", () => {
  test("should_show_print_slash_chinese_title_for_english_print_on_zhCN", async ({
    page,
  }) => {
    await page.goto("/zh-CN/cards/base1-4");
    await expect(page.getByTestId("official-card")).toBeVisible({
      timeout: 20_000,
    });
    // Phase A may briefly show English; Phase B must land bilingual title.
    await expect(page.getByTestId("card-title")).toHaveText(
      /Charizard\/[\u4e00-\u9fff]/i,
      { timeout: 60_000 },
    );
    await expect(page.getByTestId("card-translate-error")).toHaveCount(0);
  });

  test("should_keep_english_title_on_en_locale", async ({ page }) => {
    await page.goto("/en/cards/base1-4");
    await expect(page.getByTestId("official-card")).toBeVisible({
      timeout: 20_000,
    });
    await expect(page.getByTestId("card-title")).toContainText(/Charizard/i);
    await expect(page.getByTestId("card-title")).not.toHaveText(/\//);
    await expect(page.getByTestId("card-translating")).toHaveCount(0);
  });
});
