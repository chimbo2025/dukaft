// Production build that runs on plain Node (the default targets Cloudflare),
// for local testing such as `npm run check:offline`. Works on Windows too.
import { spawnSync } from "node:child_process";

const result = spawnSync("npx", ["vite", "build"], {
  stdio: "inherit",
  shell: true,
  env: { ...process.env, NITRO_PRESET: "node-server" },
});
process.exit(result.status ?? 1);
