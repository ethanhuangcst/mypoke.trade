import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "path";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    setupFiles: ["./vitest.setup.ts"],
    include: [
      "src/**/*.{test,spec}.{ts,tsx}",
      "apps/agent/**/*.{test,spec}.{ts,tsx}",
      "apps/rag/**/*.{test,spec}.{ts,tsx}",
      "scripts/**/*.{test,spec}.{ts,tsx}",
    ],
    coverage: {
      provider: "v8",
      reporter: ["text", "lcov"],
      // Catalog + auth pure libs (UI/routes covered by Playwright + integration).
      include: [
        "src/lib/catalog/**/*.ts",
        "src/lib/pokemon/resolve-search-name.ts",
        "src/lib/tcgdex/langs.ts",
        "src/lib/tcgdex/map.ts",
        "src/lib/tcgdex/client.ts",
        "src/lib/auth/return-url.ts",
        "src/lib/auth/password.ts",
        "src/lib/auth/schemas.ts",
        "src/lib/auth/display.ts",
        "src/lib/auth/last-list-url.ts",
        "src/lib/auth/constants.ts",
        "src/lib/collection/**/*.ts",
        "src/lib/agent/should-translate.ts",
        "src/lib/agent/fields-hash.ts",
        "apps/agent/src/parse-model-json.ts",
        "apps/agent/src/auth.ts",
      ],
      exclude: ["**/*.{test,spec}.{ts,tsx}"],
      thresholds: {
        lines: 80,
        statements: 80,
        functions: 80,
        branches: 70,
      },
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
