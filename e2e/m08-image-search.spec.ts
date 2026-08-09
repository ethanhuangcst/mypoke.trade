import { expect, test } from "@playwright/test";
import path from "node:path";

/**
 * Stub BFF image search — does not call real VL.
 * Uses a real JPEG from test-cards/ only as multipart payload.
 */
test.describe("M08 image search (recognize panel + text search)", () => {
  test("should_auto_search_and_clear_all_on_close", async ({ page }) => {
    await page.route("**/api/search/image", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          ok: true,
          candidates: [
            {
              id: "ja.SV4a-079",
              name: "ネイティオ",
              localId: "079",
              set: "SV4a",
              score: 0.9,
            },
          ],
          clues: {
            name: "ネイティオ",
            nameTranslated: "天然鸟",
            localId: "079",
            setHint: "SV4a",
            rarityHint: "Rare",
            printLanguage: "ja",
            confidence: 0.9,
          },
        }),
      });
    });

    await page.route("**/api/search?**", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          items: [
            {
              id: "ja.SV4a-079",
              name: "ネイティオ",
              localId: "079",
              setName: "シャイニートレジャーex",
              imageUrl: null,
              priceUsd: 0.12,
              printLanguage: "ja",
            },
          ],
          page: 1,
          pageSize: 24,
          hasMore: false,
        }),
      });
    });

    await page.goto("/zh-CN/catalog");
    await expect(page.getByTestId("upload-search")).toBeVisible();
    await expect(page.getByTestId("search-input")).toHaveAttribute(
      "placeholder",
      /皮卡丘 25/,
    );
    const fixture = path.join(process.cwd(), "test-cards", "exemplars/LP-001.jpg");
    await page.getByTestId("upload-search-input").setInputFiles(fixture);

    // Auto-navigates to search + shows panel (no manual Search click)
    await expect(page.getByTestId("search-title")).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.getByTestId("ai-recognize")).toBeVisible();
    await expect(page.getByTestId("search-input")).toHaveValue("ネイティオ 079");
    await expect(page.getByTestId("ai-recognize-facts")).toContainText("印刷语言");
    await expect(page.getByTestId("ai-recognize-facts")).toContainText(
      "ネイティオ",
    );
    await expect(page.getByTestId("filter-set")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(page.getByTestId("filter-rarity")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(page.getByTestId("filter-print")).toContainText(/日语/);
    await expect(page.getByTestId("card-tile").first()).toContainText(
      /ネイティオ/,
    );

    await page.getByTestId("ai-recognize-close").click();
    await expect(page.getByTestId("ai-recognize")).toHaveCount(0);
    await expect(page.getByTestId("search-input")).toHaveValue("");
    await expect(page.getByTestId("filter-set")).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    await expect(page.getByTestId("card-tile")).toHaveCount(0);
  });

  test("should_clear_prior_search_when_reupload_starts_recognizing", async ({
    page,
  }) => {
    let imageCalls = 0;
    await page.route("**/api/search/image", async (route) => {
      imageCalls += 1;
      const body = {
        ok: true,
        candidates: [
          {
            id: imageCalls === 1 ? "ja.SV4a-079" : "ja.M1S-047",
            name: imageCalls === 1 ? "ネイティオ" : "ボチ",
            localId: imageCalls === 1 ? "079" : "047",
            set: imageCalls === 1 ? "SV4a" : "M1S",
            score: 0.9,
          },
        ],
        clues: {
          name: imageCalls === 1 ? "ネイティオ" : "ボチ",
          localId: imageCalls === 1 ? "079" : "047",
          setHint: imageCalls === 1 ? "SV4a" : "M1S",
          rarityHint: "Common",
          printLanguage: "ja",
          confidence: 0.9,
        },
      };
      if (imageCalls >= 2) {
        await new Promise((r) => setTimeout(r, 800));
      }
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(body),
      });
    });

    await page.route("**/api/search?**", async (route) => {
      const url = new URL(route.request().url());
      const q = url.searchParams.get("q") ?? "";
      const name = q.includes("ボチ") ? "ボチ" : "ネイティオ";
      const id = name === "ボチ" ? "ja.M1S-047" : "ja.SV4a-079";
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          items: q.trim()
            ? [
                {
                  id,
                  name,
                  localId: name === "ボチ" ? "047" : "079",
                  setName: "set",
                  imageUrl: null,
                  priceUsd: 0.1,
                  printLanguage: "ja",
                },
              ]
            : [],
          page: 1,
          pageSize: 24,
          hasMore: false,
        }),
      });
    });

    await page.goto("/zh-CN/search");
    const first = path.join(process.cwd(), "test-cards", "exemplars/LP-001.jpg");
    const second = path.join(process.cwd(), "test-cards", "exemplars/LP-004.jpg");
    await page.getByTestId("upload-search-input").setInputFiles(first);
    await expect(page.getByTestId("search-input")).toHaveValue("ネイティオ 079", {
      timeout: 15_000,
    });
    await expect(page.getByTestId("card-tile").first()).toContainText(
      /ネイティオ/,
    );

    await page.getByTestId("upload-search-input").setInputFiles(second);
    await expect(page.getByTestId("image-search-loading")).toBeVisible();
    await expect(page.getByTestId("image-search-scan")).toBeVisible();
    await expect(page.getByTestId("image-search-progress")).toBeVisible();
    await expect(page.getByTestId("search-input")).toHaveValue("");
    await expect(page.getByTestId("filter-set")).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    await expect(page.getByTestId("card-tile")).toHaveCount(0);

    await expect(page.getByTestId("search-input")).toHaveValue("ボチ 047", {
      timeout: 15_000,
    });
    await expect(page.getByTestId("card-tile").first()).toContainText(/ボチ/);
  });

  test("should_offer_text_search_fallback_when_empty", async ({ page }) => {
    await page.route("**/api/search/image", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          ok: true,
          empty: true,
          candidates: [],
          clues: { confidence: 0 },
        }),
      });
    });

    await page.goto("/zh-CN/search");
    const fixture = path.join(process.cwd(), "test-cards", "exemplars/LP-001.jpg");
    await page.getByTestId("upload-search-input").setInputFiles(fixture);
    await expect(page.getByTestId("image-search-empty")).toBeVisible({
      timeout: 15_000,
    });
    await page.getByTestId("image-search-fallback-text").click();
    await expect(page.getByTestId("search-input")).toBeFocused();
  });

  test("should_show_unavailable_not_invalid_request_when_agent_down", async ({
    page,
  }) => {
    await page.route("**/api/search/image", async (route) => {
      await route.fulfill({
        status: 502,
        contentType: "application/json",
        body: JSON.stringify({
          ok: false,
          error_code: "LLM_FAILED",
          message_key: "error.agent.unavailable",
          retryable: true,
        }),
      });
    });

    await page.goto("/zh-CN/catalog");
    const fixture = path.join(process.cwd(), "test-cards", "exemplars/LP-001.jpg");
    await page.getByTestId("upload-search-input").setInputFiles(fixture);
    await expect(page.getByTestId("image-search-error")).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.getByTestId("image-search-error")).toContainText(
      /未就绪|unavailable|利用できません/i,
    );
    await expect(page.getByTestId("image-search-error")).not.toContainText(
      /请求无效|Invalid request/i,
    );
  });
});
