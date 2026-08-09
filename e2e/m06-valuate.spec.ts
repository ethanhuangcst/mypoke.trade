import { expect, test } from "@playwright/test";

/**
 * Requires full stack: Web + Agent + RAG + indexed corpus + DashScope.
 */
test.describe("M06 owned valuation", () => {
  const password = "password123";

  test("should_estimate_after_condition_and_allow_save", async ({ page }) => {
    const email = `e2e-m06-${Date.now()}@example.com`;

    await page.goto("/zh-CN/register");
    await page.getByTestId("register-name").fill("M06 Trainer");
    await page.getByTestId("register-email").fill(email);
    await page.getByTestId("register-password").fill(password);
    await page.getByTestId("register-submit").click();
    await expect(page.getByTestId("user-chip")).toBeVisible({ timeout: 15_000 });

    await page.goto("/zh-CN/cards/base1-4/own");
    await expect(page.getByTestId("own-edit")).toBeVisible({ timeout: 20_000 });
    await page.getByTestId("own-cond-LP").click();

    await expect(page.getByTestId("own-valuation-progress")).toBeVisible({
      timeout: 5_000,
    });
    await expect(page.getByTestId("own-save")).toBeDisabled();

    await expect(page.getByTestId("own-valuation-value")).toBeVisible({
      timeout: 90_000,
    });
    await expect(page.getByTestId("own-valuation-progress")).toHaveCount(0);
    await expect(page.getByTestId("own-save")).toBeEnabled();
    await page.getByTestId("own-save").click();
    await expect(page.getByTestId("own-success")).toBeVisible({
      timeout: 20_000,
    });
  });
});
