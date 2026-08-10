import { expect, test } from "@playwright/test";

/**
 * M10 demo B: binder owned tab total = sum of persisted AI valuations.
 * Requires full stack: Web + Agent + RAG + indexed corpus + DashScope.
 */
test.describe("M10 binder valuation total", () => {
  const password = "password123";

  test("should_sum_valuations_in_owned_total_bar", async ({ page }) => {
    const email = `e2e-m10-bind-${Date.now()}@example.com`;

    await page.goto("/zh-CN/register");
    await page.getByTestId("register-name").fill("M10 Binder");
    await page.getByTestId("register-email").fill(email);
    await page.getByTestId("register-password").fill(password);
    await page.getByTestId("register-submit").click();
    await expect(page.getByTestId("user-chip")).toBeVisible({ timeout: 15_000 });

    // Own a card with a real valuation (condition triggers valuate).
    await page.goto("/zh-CN/cards/base1-4/own");
    await expect(page.getByTestId("own-edit")).toBeVisible({ timeout: 20_000 });
    await page.getByTestId("own-cond-LP").click();
    await expect(page.getByTestId("own-valuation-value")).toBeVisible({
      timeout: 90_000,
    });
    await page.getByTestId("own-save").click();
    await expect(page.getByTestId("own-success")).toBeVisible({
      timeout: 20_000,
    });

    // Open the binder owned tab and assert the valuation total bar.
    await page.goto("/zh-CN/binder");
    await expect(page.getByTestId("binder-tab-owned")).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(page.getByTestId("binder-grid")).toBeVisible({
      timeout: 20_000,
    });
    await expect(page.getByTestId("binder-value-bar")).toContainText(
      "AI 估值合计",
    );
    await expect(page.getByTestId("binder-total")).not.toContainText("暂无估值");
    await expect(page.getByTestId("binder-tile-valuation").first()).toBeVisible({
      timeout: 10_000,
    });
  });
});
