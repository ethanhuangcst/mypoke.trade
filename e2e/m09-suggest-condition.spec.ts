import { expect, test } from "@playwright/test";
import path from "node:path";

/**
 * Stub BFF — does not call real VL/Agent/DB for the AI paths.
 * Uses a real JPEG from test-cards/ only as multipart payload.
 * Verifies: upload → AI notice → AI badge → prefill → user can change → save with customImageUrl.
 */
test.describe("M09 suggest condition (custom photo + AI suggest + save)", () => {
  const password = "password123";

  test("should_upload_photo_then_prefill_ai_condition_and_save", async ({
    page,
  }) => {
    const email = `e2e-m09-${Date.now()}@example.com`;

    await page.goto("/zh-CN/register");
    await page.getByTestId("register-name").fill("M09 Trainer");
    await page.getByTestId("register-email").fill(email);
    await page.getByTestId("register-password").fill(password);
    await page.getByTestId("register-submit").click();
    await expect(page.getByTestId("user-chip")).toBeVisible({ timeout: 15_000 });

    await page.goto("/zh-CN/cards/base1-4/own");
    await expect(page.getByTestId("own-edit")).toBeVisible({ timeout: 20_000 });

    let uploadCalls = 0;
    let suggestCalls = 0;
    let savedBody = null;

    await page.route("**/api/me/copies/upload-image", async (route) => {
      uploadCalls += 1;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ ok: true, url: "/uploads/copies/test/photo.jpg" }),
      });
    });

    await page.route("**/api/agent/suggest-condition", async (route) => {
      suggestCalls += 1;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          ok: true,
          condition_code: "LP",
          rationale: "Light corner whitening.",
          disclaimer_key: "agent.disclaimer.condition_suggestion",
          confidence: 0.8,
        }),
      });
    });

    await page.route("**/api/agent/valuate", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          ok: true,
          value_usd: 90,
          currency: "USD",
          summary: "参考价",
          sources: {
            mcp: { card_id: "base1-4", price_usd: 120 },
            rag: { source_ids: [], unavailable: true },
          },
          disclaimer_key: "agent.disclaimer.valuation",
        }),
      });
    });

    await page.route("**/api/me/copies", async (route) => {
      if (route.request().method() === "POST") {
        const json = route.request().postDataJSON();
        savedBody = json;
        await route.fulfill({
          status: 201,
          contentType: "application/json",
          body: JSON.stringify({ copy: { id: "copy-1", status: "owned" } }),
        });
      } else {
        await route.continue();
      }
    });

    const fixture = path.join(process.cwd(), "test-cards", "exemplars/LP-001.jpg");
    await page.getByTestId("own-photo-input").setInputFiles(fixture);

    await expect(page.getByTestId("own-ai-notice")).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.getByTestId("own-ai-badge")).toBeVisible();
    // AI prefilled LP
    await expect(page.getByTestId("own-cond-LP")).toHaveAttribute(
      "aria-checked",
      "true",
    );

    // User can change the grade
    await page.getByTestId("own-cond-NM").click();
    await expect(page.getByTestId("own-cond-NM")).toHaveAttribute(
      "aria-checked",
      "true",
    );

    await expect(uploadCalls).toBe(1);
    await expect(suggestCalls).toBe(1);

    await page.getByTestId("own-save").click();
    await expect(page.getByTestId("own-success")).toBeVisible({
      timeout: 15_000,
    });

    expect(savedBody).toBeTruthy();
    const body = savedBody;
    expect(body.conditionCode).toBe("NM");
    expect(body.customImageUrl).toBe("/uploads/copies/test/photo.jpg");
  });

  test("should_allow_manual_pick_when_suggest_fails", async ({ page }) => {
    const email = `e2e-m09-fail-${Date.now()}@example.com`;

    await page.goto("/zh-CN/register");
    await page.getByTestId("register-name").fill("M09 Fail");
    await page.getByTestId("register-email").fill(email);
    await page.getByTestId("register-password").fill(password);
    await page.getByTestId("register-submit").click();
    await expect(page.getByTestId("user-chip")).toBeVisible({ timeout: 15_000 });

    await page.goto("/zh-CN/cards/base1-4/own");
    await expect(page.getByTestId("own-edit")).toBeVisible({ timeout: 20_000 });

    await page.route("**/api/me/copies/upload-image", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ ok: true, url: "/uploads/copies/test/photo.jpg" }),
      });
    });

    await page.route("**/api/agent/suggest-condition", async (route) => {
      await route.fulfill({
        status: 422,
        contentType: "application/json",
        body: JSON.stringify({
          ok: false,
          error_code: "VISION_FAILED",
          retryable: true,
          message_key: "error.agent.suggest_condition_failed",
        }),
      });
    });

    const fixture = path.join(process.cwd(), "test-cards", "exemplars/LP-001.jpg");
    await page.getByTestId("own-photo-input").setInputFiles(fixture);

    await expect(page.getByTestId("own-suggest-error")).toBeVisible({
      timeout: 15_000,
    });
    // No AI badge, no prefill
    await expect(page.getByTestId("own-ai-badge")).toHaveCount(0);
    await expect(page.getByTestId("own-cond-LP")).toHaveAttribute(
      "aria-checked",
      "false",
    );

    // User can still pick manually and save
    await page.getByTestId("own-cond-MP").click();
    await page.getByTestId("own-save").click();
    await expect(page.getByTestId("own-success")).toBeVisible({
      timeout: 15_000,
    });
  });

  test("should_restore_official_image_and_clear_ai_badge", async ({ page }) => {
    const email = `e2e-m09-restore-${Date.now()}@example.com`;

    await page.goto("/zh-CN/register");
    await page.getByTestId("register-name").fill("M09 Restore");
    await page.getByTestId("register-email").fill(email);
    await page.getByTestId("register-password").fill(password);
    await page.getByTestId("register-submit").click();
    await expect(page.getByTestId("user-chip")).toBeVisible({ timeout: 15_000 });

    await page.goto("/zh-CN/cards/base1-4/own");
    await expect(page.getByTestId("own-edit")).toBeVisible({ timeout: 20_000 });

    await page.route("**/api/me/copies/upload-image", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ ok: true, url: "/uploads/copies/test/photo.jpg" }),
      });
    });

    await page.route("**/api/agent/suggest-condition", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          ok: true,
          condition_code: "LP",
          rationale: "Light wear.",
          disclaimer_key: "agent.disclaimer.condition_suggestion",
        }),
      });
    });

    const fixture = path.join(process.cwd(), "test-cards", "exemplars/LP-001.jpg");
    await page.getByTestId("own-photo-input").setInputFiles(fixture);
    await expect(page.getByTestId("own-ai-badge")).toBeVisible({ timeout: 15_000 });
    await expect(page.getByTestId("own-photo")).toHaveAttribute(
      "data-photo-state",
      "custom",
    );

    await page.getByTestId("own-photo-restore").click();
    await expect(page.getByTestId("own-photo")).toHaveAttribute(
      "data-photo-state",
      "official",
    );
    await expect(page.getByTestId("own-ai-badge")).toHaveCount(0);
    await expect(page.getByTestId("own-ai-notice")).toHaveCount(0);
    // Condition retained (LP from AI) — user's current choice preserved
    await expect(page.getByTestId("own-cond-LP")).toHaveAttribute(
      "aria-checked",
      "true",
    );
  });
});
