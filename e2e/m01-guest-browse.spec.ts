import { expect, test } from "@playwright/test";

test.describe("M01 guest browse", () => {
  test("should_land_on_catalog_with_locale_and_nav", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/zh-CN\/catalog/);
    await expect(page.getByTestId("locale-switch")).toBeVisible();
    await expect(page.getByTestId("nav-catalog")).toHaveAttribute(
      "data-active",
      "true",
    );
    await expect(page.getByTestId("filter-bar")).toBeVisible();
    await expect(page.getByTestId("card-grid")).toBeVisible({ timeout: 15_000 });
    await expect(page.getByTestId("card-tile").first()).toBeVisible();
  });

  test("should_switch_locale_to_english", async ({ page }) => {
    await page.goto("/zh-CN/catalog");
    await page.getByTestId("locale-switch").getByRole("button", { name: "EN" }).click();
    await expect(page).toHaveURL(/\/en\/catalog/);
    await expect(page.getByTestId("nav-catalog")).toBeVisible();
  });

  test("should_search_and_open_official_card", async ({ page }) => {
    await page.goto("/zh-CN/catalog");
    await page.getByTestId("search-input").fill("Charizard");
    await page.getByTestId("search-submit").click();
    await expect(page).toHaveURL(/\/zh-CN\/search\?.*q=Charizard/);
    await expect(page.getByTestId("card-tile").first()).toBeVisible({
      timeout: 15_000,
    });
    await page.getByTestId("card-tile").first().click();
    await expect(page.getByTestId("official-card")).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.getByTestId("card-price")).toBeVisible();
    const imageTrigger = page.getByTestId("card-image-trigger");
    if (await imageTrigger.count()) {
      await imageTrigger.click();
      await expect(page.getByTestId("image-lightbox")).toBeVisible();
      await page.getByTestId("image-lightbox-close").click();
      await expect(page.getByTestId("image-lightbox")).toHaveCount(0);
      await expect(page.getByTestId("official-card")).toBeVisible();
    }
    await page.getByTestId("card-close").click();
  });

  test("should_redirect_guest_binder_to_login", async ({ page }) => {
    await page.goto("/zh-CN/catalog");
    await page.getByTestId("nav-binder").click();
    await expect(page).toHaveURL(/\/zh-CN\/login\?.*next=/);
    await expect(page.getByTestId("login-form")).toBeVisible();
  });
});
