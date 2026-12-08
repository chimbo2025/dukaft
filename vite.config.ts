// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import type { Plugin } from "vite";

/**
 * Writes /sw.js from src/pwa/service-worker.js, filled in with this build's
 * hashed files, so the app can open offline. Production builds only.
 */
function serviceWorker(): Plugin {
  return {
    name: "dukaft-service-worker",
    apply: "build",
    generateBundle(_options, bundle) {
      if (this.environment.name !== "client") return;
      const assets = Object.keys(bundle)
        .filter((file) => file.startsWith("assets/") && !file.endsWith(".map"))
        .map((file) => `/${file}`)
        .sort();
      const template = readFileSync(
        new URL("./src/pwa/service-worker.js", import.meta.url),
        "utf8",
      );
      const version = createHash("sha256")
        .update(template)
        .update(assets.join("\n"))
        .digest("hex")
        .slice(0, 12);
      this.emitFile({
        type: "asset",
        fileName: "sw.js",
        source: template
          .replace('"__DUKAFT_VERSION__"', JSON.stringify(version))
          .replace("__DUKAFT_ASSETS__", JSON.stringify(assets)),
      });
    },
  };
}

export default defineConfig({
  plugins: [serviceWorker()],
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
});
