import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "path";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    include: ["src/**/*.{test,spec}.{ts,tsx}"],
    coverage: {
      provider: "v8",
      reporter: ["text", "lcov"],
      // M01 unit-gate: pure catalog libs. UI critical paths covered by Playwright e2e.
      include: [
        "src/lib/catalog/**/*.ts",
        "src/lib/pokemon/resolve-search-name.ts",
        "src/lib/tcgdex/langs.ts",
        "src/lib/tcgdex/map.ts",
        "src/lib/tcgdex/client.ts",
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
