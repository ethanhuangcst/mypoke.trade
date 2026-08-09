import { expect, test } from "@playwright/test";

test.describe("M04 want list", () => {
  const password = "password123";

  test("should_add_want_show_success_and_list", async ({ page }) => {
    const email = `e2e-m04-${Date.now()}@example.com`;

    await page.goto("/zh-CN/register");
    await page.getByTestId("register-name").fill("M04 Trainer");
    await page.getByTestId("register-email").fill(email);
    await page.getByTestId("register-password").fill(password);
    await page.getByTestId("register-submit").click();
    await expect(page.getByTestId("user-chip")).toBeVisible({ timeout: 15_000 });

    await page.goto("/zh-CN/cards/base1-4");
    await expect(page.getByTestId("official-card")).toBeVisible({
      timeout: 20_000,
    });
    await page.getByTestId("card-action-want").click();

    await expect(page.getByTestId("want-success")).toBeVisible({
      timeout: 15_000,
    });
    await page.getByTestId("want-success-list").click();

    await expect(page).toHaveURL(/\/zh-CN\/want/, { timeout: 15_000 });
    await expect(page.getByTestId("want-shell")).toBeVisible();
    await expect(page.getByTestId("want-grid")).toBeVisible({
      timeout: 20_000,
    });
    await expect(page.getByTestId("want-tile").first()).toBeVisible();
    await expect(page.getByTestId("want-value-bar")).toBeVisible();
  });

  test("should_show_already_exists_on_duplicate_want", async ({ page }) => {
    const email = `e2e-m04-dup-${Date.now()}@example.com`;

    await page.goto("/zh-CN/register");
    await page.getByTestId("register-name").fill("M04 Dup");
    await page.getByTestId("register-email").fill(email);
    await page.getByTestId("register-password").fill(password);
    await page.getByTestId("register-submit").click();
    await expect(page.getByTestId("user-chip")).toBeVisible({ timeout: 15_000 });

    await page.goto("/zh-CN/cards/base1-4");
    await expect(page.getByTestId("official-card")).toBeVisible({
      timeout: 20_000,
    });
    await page.getByTestId("card-action-want").click();
    await expect(page.getByTestId("want-success")).toBeVisible({
      timeout: 15_000,
    });
    await page.getByTestId("want-success-return").click();
    await expect(page.getByTestId("official-card")).toBeVisible({
      timeout: 15_000,
    });

    await page.getByTestId("card-action-want").click();
    await expect(page.getByTestId("card-want-error")).toBeVisible({
      timeout: 10_000,
    });
    await expect(page.getByTestId("want-success")).toHaveCount(0);
  });
});
