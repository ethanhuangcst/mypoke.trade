import { expect, test } from "@playwright/test";

/**
 * M10 demo C (reset): password reset request flow. The real Resend send is
 * verified by `npm run verify:apis`; CI stays non-destructive. The confirm
 * token path is covered by integration tests; this E2E covers the UI flow
 * and the invalid-token confirm path.
 */
test.describe("M10 password reset (APP-ACCT-003)", () => {
  const password = "password123";

  test("should_request_reset_and_not_reveal_account_existence", async ({
    page,
  }) => {
    const email = `e2e-m10-reset-${Date.now()}@example.com`;

    await page.goto("/zh-CN/register");
    await page.getByTestId("register-name").fill("M10 Reset");
    await page.getByTestId("register-email").fill(email);
    await page.getByTestId("register-password").fill(password);
    await page.getByTestId("register-submit").click();
    await expect(page.getByTestId("user-chip")).toBeVisible({
      timeout: 15_000,
    });

    await page.goto("/zh-CN/account/reset");
    await expect(page.getByTestId("reset-request")).toBeVisible();
    await page.getByTestId("reset-email").fill(email);
    await page.getByTestId("reset-submit").click();
    await expect(page.getByTestId("reset-request-done")).toBeVisible({
      timeout: 15_000,
    });
    // Same message for an unknown email — no enumeration.
    await page.goto("/zh-CN/account/reset");
    await page.getByTestId("reset-email").fill(`no-${email}`);
    await page.getByTestId("reset-submit").click();
    await expect(page.getByTestId("reset-request-done")).toBeVisible({
      timeout: 15_000,
    });
  });

  test("should_show_confirm_form_and_reject_invalid_token", async ({
    page,
  }) => {
    await page.goto("/zh-CN/account/reset?token=invalid-token");
    await expect(page.getByTestId("reset-confirm")).toBeVisible();
    await page.getByTestId("reset-password").fill("newpassword123");
    await page.getByTestId("reset-confirm-submit").click();
    await expect(page.getByTestId("reset-error")).toBeVisible({
      timeout: 15_000,
    });
  });
});
