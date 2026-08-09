import { expect, test } from "@playwright/test";

test.describe("M03 owned collection", () => {
  const password = "password123";

  test("should_own_card_with_condition_show_success_and_binder", async ({
    page,
  }) => {
    const email = `e2e-m03-${Date.now()}@example.com`;

    await page.goto("/zh-CN/register");
    await page.getByTestId("register-name").fill("M03 Trainer");
    await page.getByTestId("register-email").fill(email);
    await page.getByTestId("register-password").fill(password);
    await page.getByTestId("register-submit").click();
    await expect(page.getByTestId("user-chip")).toBeVisible({ timeout: 15_000 });

    await page.goto("/zh-CN/cards/base1-4");
    await expect(page.getByTestId("official-card")).toBeVisible({
      timeout: 20_000,
    });
    await page.getByTestId("card-action-own").click();

    await expect(page).toHaveURL(/\/zh-CN\/cards\/base1-4\/own/, {
      timeout: 15_000,
    });
    await expect(page.getByTestId("own-edit")).toBeVisible({ timeout: 20_000 });
    await page.getByTestId("own-cond-NM").click();
    await page.getByTestId("own-save").click();

    await expect(page.getByTestId("own-success")).toBeVisible({
      timeout: 15_000,
    });
    await page.getByTestId("own-success-return").click();

    await expect(page).toHaveURL(/\/zh-CN\/cards\/base1-4/, { timeout: 15_000 });
    await expect(page.getByTestId("official-card")).toBeVisible({
      timeout: 15_000,
    });
    await page.getByTestId("card-close").click();
    await expect(page).toHaveURL(/\/zh-CN\/catalog/, { timeout: 15_000 });
    await expect(page.getByTestId("own-edit")).toHaveCount(0);
  });

  test("should_open_lightbox_from_own_edit_official_thumbnail", async ({
    page,
  }) => {
    const email = `e2e-m03-lb-${Date.now()}@example.com`;

    await page.goto("/zh-CN/register");
    await page.getByTestId("register-name").fill("M03 Lightbox");
    await page.getByTestId("register-email").fill(email);
    await page.getByTestId("register-password").fill(password);
    await page.getByTestId("register-submit").click();
    await expect(page.getByTestId("user-chip")).toBeVisible({ timeout: 15_000 });

    await page.goto("/zh-CN/cards/base1-4/own");
    await expect(page.getByTestId("own-edit")).toBeVisible({ timeout: 20_000 });
    await expect(page.getByTestId("own-photo-trigger")).toBeVisible();
    await page.getByTestId("own-photo-trigger").click();
    await expect(page.getByTestId("image-lightbox")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("image-lightbox")).toHaveCount(0);
    await expect(page.getByTestId("own-edit")).toBeVisible();
  });

  test("should_dismiss_own_edit_to_catalog_not_history_back", async ({
    page,
  }) => {
    const email = `e2e-m03-close-${Date.now()}@example.com`;
    const password = "password123";

    await page.goto("/zh-CN/register");
    await page.getByTestId("register-name").fill("M03 Close");
    await page.getByTestId("register-email").fill(email);
    await page.getByTestId("register-password").fill(password);
    await page.getByTestId("register-submit").click();
    await expect(page.getByTestId("user-chip")).toBeVisible({ timeout: 15_000 });

    await page.goto("/zh-CN/catalog?printLang=en");
    await expect(page.getByTestId("card-grid")).toBeVisible({ timeout: 20_000 });
    await page.getByTestId("card-tile").first().click();
    await expect(page.getByTestId("official-card")).toBeVisible({
      timeout: 20_000,
    });
    await page.getByTestId("card-action-own").click();
    await expect(page.getByTestId("own-edit")).toBeVisible({ timeout: 15_000 });
    await page.getByTestId("own-close").click();
    await expect(page).toHaveURL(/\/zh-CN\/catalog/, { timeout: 15_000 });
    await expect(page).toHaveURL(/printLang=en/);
    await expect(page.getByTestId("own-edit")).toHaveCount(0);
  });
});
