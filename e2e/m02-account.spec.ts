import { expect, test } from "@playwright/test";

test.describe("M02 account and return flow", () => {
  const password = "password123";

  test("should_register_login_show_header_and_protect_binder", async ({
    page,
  }) => {
    const email = `e2e-m02-${Date.now()}@example.com`;

    await page.goto("/zh-CN/register");
    await page.getByTestId("register-name").fill("E2E Trainer");
    await page.getByTestId("register-email").fill(email);
    await page.getByTestId("register-password").fill(password);
    await page.getByTestId("register-submit").click();

    await expect(page.getByTestId("user-chip")).toBeVisible({ timeout: 15_000 });
    await expect(page.getByTestId("user-greeting")).toContainText("E2E Trainer");

    await page.getByTestId("sign-out").click();
    await expect(page.getByTestId("guest-label")).toBeVisible({ timeout: 10_000 });

    await page.getByTestId("nav-binder").click();
    await expect(page).toHaveURL(/\/zh-CN\/login\?.*next=/);
    await expect(page.getByTestId("login-form")).toBeVisible();

    await page.getByTestId("login-email").fill(email);
    await page.getByTestId("login-password").fill(password);
    await page.getByTestId("login-submit").click();

    await expect(page).toHaveURL(/\/zh-CN\/binder/, { timeout: 15_000 });
    await expect(page.getByTestId("binder-shell")).toBeVisible();
    await expect(page.getByTestId("user-chip")).toBeVisible();
  });

  test("should_show_change_password_from_account_page", async ({ page }) => {
    const email = `e2e-m02-acct-${Date.now()}@example.com`;

    await page.goto("/zh-CN/register");
    await page.getByTestId("register-name").fill("Account PW");
    await page.getByTestId("register-email").fill(email);
    await page.getByTestId("register-password").fill(password);
    await page.getByTestId("register-submit").click();
    await expect(page.getByTestId("user-chip")).toBeVisible({ timeout: 15_000 });

    await page.goto("/zh-CN/account");
    await expect(page.getByTestId("account-shell")).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.getByTestId("account-change-password")).toBeVisible();
    await page.getByTestId("account-change-password").click();
    await expect(page).toHaveURL(/\/zh-CN\/account\/reset/, { timeout: 10_000 });
    await expect(page.getByTestId("reset-request-form")).toBeVisible();
    await expect(page.getByTestId("reset-email")).toHaveValue(email);
  });

  test("should_return_to_official_card_after_guest_collect_action", async ({
    page,
  }) => {
    const email = `e2e-m02-card-${Date.now()}@example.com`;

    await page.goto("/zh-CN/register");
    await page.getByTestId("register-name").fill("Card Return");
    await page.getByTestId("register-email").fill(email);
    await page.getByTestId("register-password").fill(password);
    await page.getByTestId("register-submit").click();
    await expect(page.getByTestId("user-chip")).toBeVisible({ timeout: 15_000 });
    await page.getByTestId("sign-out").click();
    await expect(page.getByTestId("guest-label")).toBeVisible({ timeout: 10_000 });

    await page.goto("/zh-CN/cards/base1-4");
    await expect(page.getByTestId("official-card")).toBeVisible({
      timeout: 20_000,
    });
    await expect(page.getByTestId("card-actions")).toBeVisible();
    await page.getByTestId("card-action-own").click();
    await expect(page).toHaveURL(/\/zh-CN\/login\?.*next=/, { timeout: 10_000 });

    await expect(page.getByTestId("login-form")).toBeVisible();
    await page.getByTestId("login-email").fill(email);
    await page.getByTestId("login-password").fill(password);
    await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes("/api/auth/login") && res.request().method() === "POST",
      ),
      page.getByTestId("login-submit").click(),
    ]);

    await expect(page).toHaveURL(/\/zh-CN\/cards\/base1-4/, { timeout: 15_000 });
    await expect(page.getByTestId("official-card")).toBeVisible({
      timeout: 15_000,
    });
  });
});
