// Kept apart from vite.config.ts so tests do not load the TanStack Start,
// Nitro and Lovable build plugins.
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  // Separate from the build's cache: sharing it made test runs fail at random.
  cacheDir: "node_modules/.vitest",
  test: {
    include: ["src/**/*.test.ts"],
    environment: "node",
  },
});
