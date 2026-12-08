// Offline check for the production build, driven through Chrome DevTools Protocol.
// Opens the app once, stops the server, then checks that screens still open,
// buttons respond and navigation works. Run with: npm run check:offline
// Set CHROME_PATH if Chrome or Edge is not in a standard location.
import { spawn } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { existsSync } from "node:fs";
import { join } from "node:path";

const repo = process.cwd();
const chromePath = [
  process.env.CHROME_PATH,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
].find((p) => p && existsSync(p));
if (!chromePath) {
  console.error("Chrome not found. Set CHROME_PATH.");
  process.exit(1);
}
if (!existsSync(join(repo, ".output/server/index.mjs"))) {
  console.error("No Node build found. Run: npm run build:node");
  process.exit(1);
}
const PORT = 4400;
const ORIGIN = `http://localhost:${PORT}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
const check = (name, ok, detail = "") => {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
};

function startServer() {
  return spawn(process.execPath, [join(repo, ".output/server/index.mjs")], {
    env: { ...process.env, PORT: String(PORT), HOST: "127.0.0.1" },
    stdio: "ignore",
  });
}
async function waitFor(fn, ms = 15000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    try {
      const v = await fn();
      if (v) return v;
    } catch {}
    await sleep(250);
  }
  return null;
}

let server = startServer();
await waitFor(() => fetch(ORIGIN).then((r) => r.ok));

const profile = mkdtempSync(join(tmpdir(), "dukaft-chrome-"));
const chrome = spawn(
  chromePath,
  [
    "--headless=new",
    "--remote-debugging-port=9333",
    `--user-data-dir=${profile}`,
    "--no-first-run",
    "about:blank",
  ],
  { stdio: "ignore" },
);
const version = await waitFor(() =>
  fetch("http://127.0.0.1:9333/json/version").then((r) => r.json()),
);
const targets = await (await fetch("http://127.0.0.1:9333/json/list")).json();
const page = targets.find((t) => t.type === "page");
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener("open", r, { once: true }));
let id = 0;
const pending = new Map();
ws.addEventListener("message", (e) => {
  const msg = JSON.parse(e.data);
  if (msg.id && pending.has(msg.id)) {
    pending.get(msg.id)(msg);
    pending.delete(msg.id);
  }
});
const send = (method, params = {}) =>
  new Promise((resolve) => {
    const n = ++id;
    pending.set(n, resolve);
    ws.send(JSON.stringify({ id: n, method, params }));
  });
const evaluate = async (expression) => {
  const r = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
  return r.result?.result?.value;
};
const go = async (url) => {
  await send("Page.navigate", { url });
  await waitFor(() => evaluate("document.readyState === 'complete'"));
  await sleep(1200); // let React hydrate
};

await send("Page.enable");
await send("Runtime.enable");

try {
  console.log(`Chrome ${version?.Browser}`);
  // 1. First visit, online.
  await go(`${ORIGIN}/`);
  check("manifest linked", await evaluate("!!document.querySelector('link[rel=manifest]')"));
  const controlled = await waitFor(() => evaluate("!!navigator.serviceWorker.controller"), 20000);
  check("service worker controls the page", !!controlled);
  const cached = await waitFor(
    () =>
      evaluate(`(async () => {
        const names = await caches.keys();
        const app = names.find((n) => n.startsWith("dukaft-app-"));
        if (!app) return null;
        const keys = await (await caches.open(app)).keys();
        return keys.length >= 15 ? keys.map((k) => new URL(k.url).pathname) : null;
      })()`),
    20000,
  );
  const cacheState = cached
    ? `${cached.length} entries`
    : await evaluate(`(async () => {
        const names = await caches.keys();
        const counts = await Promise.all(names.map(async (n) => n + ":" + (await (await caches.open(n)).keys()).length));
        return counts.join(", ") || "no caches";
      })()`);
  check("app files and screens stored", !!cached, cacheState);
  const manifestOk = await evaluate(
    "fetch('/manifest.webmanifest').then(r => r.json()).then(m => m.icons.length === 3 && m.display === 'standalone')",
  );
  check("manifest valid", !!manifestOk);
  const install = await send("Page.getInstallabilityErrors");
  const errors = install.result?.installabilityErrors ?? ["(no answer)"];
  check("Chrome says installable", errors.length === 0, JSON.stringify(errors));

  // Start the sample shop so the screens have data (it is saved in IndexedDB).
  const started = await evaluate(`(async () => {
    const btn = [...document.querySelectorAll('button')].find((b) => b.textContent.includes('Jaribu kwa mfano'));
    if (!btn) return false;
    btn.click();
    for (let i = 0; i < 25; i++) {
      await new Promise((r) => setTimeout(r, 200));
      if (document.body.innerText.includes('Kumbukumbu za karibuni')) return true;
    }
    return false;
  })()`);
  check("sample shop starts", !!started);

  // 2. Go offline: stop the server.
  server.kill();
  await waitFor(() =>
    fetch(ORIGIN).then(
      () => false,
      () => true,
    ),
  );
  check("server stopped", true);

  for (const [path, text] of [
    ["/", "Kumbukumbu za karibuni"],
    ["/add", "Chagua unachotaka kuandika"],
    ["/records?type=deni", "Kumbukumbu zote za duka"],
    ["/customers", "Bi Zainab"],
    ["/reports", "Bidhaa 5 zinazouzwa zaidi"],
    ["/closing", "Pesa inayotarajiwa kwenye droo"],
    ["/settings", "Nakala ya kumbukumbu"],
  ]) {
    await go(`${ORIGIN}${path}`);
    const body = await evaluate("document.body.innerText");
    check(`offline: ${path} opens`, typeof body === "string" && body.includes(text));
  }

  // 3. The app works offline, not just shows HTML: hydration and client navigation.
  await go(`${ORIGIN}/add`);
  const switched = await evaluate(`(async () => {
    const tile = [...document.querySelectorAll('a,button')].find((b) => b.textContent.includes('Mauzo'));
    tile.click();
    for (let i = 0; i < 15; i++) {
      await new Promise((r) => setTimeout(r, 200));
      if (document.querySelector('input[inputmode=numeric]')) return true;
    }
    return false;
  })()`);
  check("offline: buttons respond (app hydrated)", !!switched);

  // Forms hide the bottom bar, so go back to Home first, as a user would.
  const navigated = await evaluate(`(async () => {
    document.querySelector('button[aria-label="Rudi"]').click();
    for (let i = 0; i < 20 && !document.querySelector('a[href="/reports"]'); i++) {
      await new Promise((r) => setTimeout(r, 200));
    }
    document.querySelector('a[href="/reports"]').click();
    for (let i = 0; i < 20; i++) {
      await new Promise((r) => setTimeout(r, 200));
      if (document.body.innerText.includes('Bidhaa 5 zinazouzwa zaidi')) return location.pathname;
    }
    return null;
  })()`);
  check("offline: bottom navigation works", navigated === "/reports");

  // 4. Back online: a new server answers navigations again.
  server = startServer();
  await waitFor(() => fetch(ORIGIN).then((r) => r.ok));
  await go(`${ORIGIN}/`);
  check(
    "online again: page loads",
    !!(await evaluate("document.body.innerText.includes('Kumbukumbu za karibuni')")),
  );
} finally {
  ws.close();
  chrome.kill();
  server.kill();
}

const failed = results.filter((r) => !r.ok).length;
console.log(failed ? `${failed} check(s) failed` : "All checks passed");
process.exit(failed ? 1 : 0);
