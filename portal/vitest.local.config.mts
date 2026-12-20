import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Tests that need the local stack. They leave no data behind.
export default defineConfig({
  resolve: { alias: { "server-only": fileURLToPath(new URL("tests/local/empty.ts", import.meta.url)) } },
  test: { include: ["tests/local/**/*.check.ts"] },
});
