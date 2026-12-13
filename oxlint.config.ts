import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";
import next from "ultracite/oxlint/next";
import react from "ultracite/oxlint/react";
import vitest from "ultracite/oxlint/vitest";

export default defineConfig({
  extends: [core, react, next, vitest],
  ignorePatterns: [
    "public/r/**",
    ".agents/**",
    ".cursor/**",
    ".changeset/**",
    ".claude/**",
    ".web-kits/**",
    "audio/**",
  ],
  overrides: [
    {
      // Test doubles: empty stubs, untyped mocks, fake classes and helper
      // components declared next to the test that uses them.
      files: ["tests/**/*.ts", "tests/**/*.tsx", "vitest.config.ts"],
      plugins: ["vitest"],
      rules: {
        "class-methods-use-this": "off",
        "no-empty-function": "off",
        "no-promise-executor-return": "off",
        "prefer-destructuring": "off",
        "promise/avoid-new": "off",
        "require-await": "off",
        "unicorn/consistent-function-scoping": "off",
        "vitest/require-mock-type-parameters": "off",
      },
    },
  ],
});
