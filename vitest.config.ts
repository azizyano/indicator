import { defineConfig } from "vitest/config";
import { resolve } from "node:path";
export default defineConfig({
  resolve: { alias: { "@": resolve(".") } },
  test: {
    include: ["tests/**/*.test.ts"],
    testTimeout: 45000,
    hookTimeout: 45000,
    fileParallelism: false,
  },
});
