import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Regression: Next standalone returns 404 for files written to public/ at runtime.
 * Browser URLs stay `/uploads/copies/...` and must rewrite to the API stream route.
 */
describe("next.config upload rewrite", () => {
  it("should_rewrite_uploads_copies_to_api_route", () => {
    const text = readFileSync(resolve(process.cwd(), "next.config.ts"), "utf8");
    expect(text).toContain("/uploads/copies/:userId/:name");
    expect(text).toContain("/api/uploads/copies/:userId/:name");
  });
});
