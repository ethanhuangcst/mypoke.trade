import { expect, test } from "@playwright/test";

test.describe("M07 previously owned lifecycle", () => {
  const password = "password123";

  test("should_want_own_no_longer_previous_tab_and_reown", async ({ page }) => {
    const email = `e2e-m07-${Date.now()}@example.com`;

    await page.goto("/zh-CN/register");
    await page.getByTestId("register-name").fill("M07 Trainer");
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

    await page.getByTestId("card-action-own").click();
    await expect(page.getByTestId("own-edit")).toBeVisible({ timeout: 15_000 });
    await page.getByTestId("own-cond-NM").click();
    await expect(page.getByTestId("own-save")).toBeEnabled({ timeout: 60_000 });
    await page.getByTestId("own-save").click();
    await expect(page.getByTestId("own-success")).toBeVisible({
      timeout: 20_000,
    });
    await page.getByTestId("own-success-binder").click();

    await expect(page.getByTestId("binder-shell")).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.getByTestId("binder-tile").first()).toBeVisible({
      timeout: 20_000,
    });
    await page.getByTestId("binder-tile").first().click();

    await expect(page.getByTestId("own-edit")).toBeVisible({ timeout: 15_000 });
    await page.getByTestId("own-no-longer").click();

    await expect(page.getByTestId("previous-edit")).toBeVisible({
      timeout: 15_000,
    });
    const note = page.getByTestId("previous-note");
    await expect(note).toBeVisible();
    await expect(note).toBeDisabled();
    await page.getByTestId("previous-reason-other").click();
    await expect(note).toBeEnabled();
    await page.getByTestId("previous-save").click();
    await expect(page.getByTestId("previous-error-msg")).toBeVisible();
    await page.getByTestId("previous-reason-sold").click();
    await expect(note).toBeDisabled();
    await page.getByTestId("previous-save").click();
    await expect(page.getByTestId("previous-success")).toBeVisible({
      timeout: 15_000,
    });
    await page.getByTestId("previous-success-return").click();
    await expect(page.getByTestId("official-card")).toBeVisible({
      timeout: 15_000,
    });
    await page.getByTestId("card-close").click();
    await expect(page).toHaveURL(/\/binder/, { timeout: 15_000 });
    await expect(page).not.toHaveURL(/tab=previous/);
    await expect(page.getByTestId("binder-shell")).toBeVisible({
      timeout: 15_000,
    });

    await page.getByTestId("binder-tab-previous").click();
    await expect(page).toHaveURL(/tab=previous/, { timeout: 15_000 });
    await expect(page.getByTestId("binder-tab-previous")).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(page.getByTestId("binder-tile").first()).toBeVisible({
      timeout: 20_000,
    });
    await page.getByTestId("binder-tile").first().click();

    await expect(page.getByTestId("previous-edit")).toBeVisible({
      timeout: 15_000,
    });
    await page.getByTestId("previous-reown").click();
    await expect(page.getByTestId("own-edit")).toBeVisible({ timeout: 15_000 });
    await page.getByTestId("own-cond-LP").click();
    await expect(page.getByTestId("own-save")).toBeEnabled({ timeout: 60_000 });
    await page.getByTestId("own-save").click();
    await expect(page.getByTestId("own-success")).toBeVisible({
      timeout: 20_000,
    });
  });
});
