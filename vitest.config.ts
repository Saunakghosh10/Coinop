import { fileURLToPath } from "node:url";

import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { "@": fileURLToPath(new URL(".", import.meta.url)) },
  },
  test: {
    coverage: {
      exclude: ["registry/**/blocks/**"],
      include: ["registry/**/*.{ts,tsx}"],
      provider: "v8",
      thresholds: { branches: 60, lines: 70 },
    },
    environment: "jsdom",
    include: ["tests/unit/**/*.test.{ts,tsx}"],
    restoreMocks: true,
    setupFiles: ["tests/unit/setup.ts"],
  },
});
