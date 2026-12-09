// Shared by the browser checks that need the backend (web-check.mjs,
// sync-check.mjs): starts a throwaway backend on port 8000 with its own
// SQLite file, the built app, and headless Chrome, and gives small helpers to
// drive pages by their visible text.
//
// Needs the backend next to this repository (../dukaft-backend, or set
// BACKEND_DIR) with its .venv installed, port 8000 free, and a Node build
// (npm run build:node): the app calls http://localhost:8000/api/v1 unless
// built with VITE_API_URL.
import { spawn, spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function waitFor(fn, ms = 20000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    try {
      const v = await fn();
      if (v) return v;
    } catch {}
    await sleep(200);
  }
  return null;
}

// Inputs are found by their visible label, buttons and links by their text.
const HELPERS = `
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const text = (el) => (el.textContent || "").replace(/\\s+/g, " ").trim();
  const visible = (el) => !!(el.offsetParent || el.getClientRects().length);
  const find = (selector, label) => {
    const all = [...document.querySelectorAll(selector)].filter(visible);
    return all.find((el) => text(el) === label) || all.find((el) => text(el).includes(label));
  };
  const click = (label, selector = "button, a, [role=radio]") => {
    const el = find(selector, label);
    if (!el) throw new Error("No button or link: " + label);
    el.click();
  };
  const input = (label) => {
    const l = find("label", label);
    if (!l) throw new Error("No label: " + label);
    return document.getElementById(l.htmlFor) || l.querySelector("input, select");
  };
  const type = (el, value) => {
    const proto = el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, "value").set.call(el, value);
    el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? "change" : "input", { bubbles: true }));
  };
  const fill = (label, value) => type(input(label), value);
  const submit = () => {
    const forms = [...document.querySelectorAll("[role=dialog] form, main form")].filter(visible);
    if (!forms.length) throw new Error("No form");
    forms[forms.length - 1].requestSubmit();
  };
  const waitText = async (t, ms = 8000) => {
    for (let i = 0; i < ms / 100; i++) {
      if (document.body.innerText.includes(t)) return true;
      await sleep(100);
    }
    return false;
  };
  const waitGone = async (selector, ms = 8000) => {
    for (let i = 0; i < ms / 100; i++) {
      if (!document.querySelector(selector)) return true;
      await sleep(100);
    }
    return false;
  };
`;

/**
 * Starts everything and returns the helpers. `name` names the temp folder
 * and the screenshot folder (.output/<name>).
 */
export async function startStack({ name, port = 4402, debugPort = 9335 }) {
  const repo = process.cwd();
  const backend = resolve(process.env.BACKEND_DIR ?? join(repo, "../dukaft-backend"));
  const python = [".venv/Scripts/python.exe", ".venv/bin/python"]
    .map((p) => join(backend, p))
    .find((p) => existsSync(p));
  const chromePath = [
    process.env.CHROME_PATH,
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
  ].find((p) => p && existsSync(p));
  for (const [ok, message] of [
    [chromePath, "Chrome not found. Set CHROME_PATH."],
    [python, `Backend not found in ${backend}. Set BACKEND_DIR.`],
    [
      existsSync(join(repo, ".output/server/index.mjs")),
      "No Node build found. Run: npm run build:node",
    ],
  ]) {
    if (!ok) {
      console.error(message);
      process.exit(1);
    }
  }

  const API_PORT = 8000;
  const origin = `http://localhost:${port}`;
  const apiBase = `http://localhost:${API_PORT}`;
  const shots = resolve(process.env.SCREENSHOT_DIR ?? join(repo, ".output", name));
  mkdirSync(shots, { recursive: true });
  const work = mkdtempSync(join(tmpdir(), `dukaft-${name}-`));

  if (
    await fetch(`${apiBase}/admin/login/`).then(
      () => true,
      () => false,
    )
  ) {
    console.error(`Port ${API_PORT} is in use. Stop the backend running there first.`);
    process.exit(1);
  }

  // A throwaway database, so the check never touches real data.
  const backendEnv = {
    ...process.env,
    DJANGO_DEBUG: "1",
    SQLITE_FILE: join(work, "check.sqlite3"),
    CORS_ALLOWED_ORIGINS: origin,
    LOGIN_RATE: "100/min",
    // Emails are written to files, so a check can read the link a user would get.
    EMAIL_BACKEND: "django.core.mail.backends.filebased.EmailBackend",
    EMAIL_FILE_PATH: join(work, "mail"),
    WEB_URL: origin,
  };
  const migrate = spawnSync(python, ["manage.py", "migrate", "-v", "0"], {
    cwd: backend,
    env: backendEnv,
  });
  if (migrate.status !== 0) {
    console.error(String(migrate.stderr));
    process.exit(1);
  }
  const api = spawn(python, ["manage.py", "runserver", String(API_PORT), "--noreload"], {
    cwd: backend,
    env: backendEnv,
    stdio: "ignore",
  });
  const app = spawn(process.execPath, [join(repo, ".output/server/index.mjs")], {
    env: { ...process.env, PORT: String(port), HOST: "127.0.0.1" },
    stdio: "ignore",
  });
  await waitFor(() => fetch(`${apiBase}/admin/login/`).then((r) => r.ok));
  await waitFor(() => fetch(origin).then((r) => r.ok));

  const chrome = spawn(
    chromePath,
    [
      "--headless=new",
      `--remote-debugging-port=${debugPort}`,
      `--user-data-dir=${join(work, "chrome")}`,
      "--no-first-run",
      "about:blank",
    ],
    { stdio: "ignore" },
  );
  await waitFor(() => fetch(`http://127.0.0.1:${debugPort}/json/version`).then((r) => r.ok));
  const targets = await (await fetch(`http://127.0.0.1:${debugPort}/json/list`)).json();
  const ws = new WebSocket(targets.find((t) => t.type === "page").webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener("open", r, { once: true }));

  let nextId = 0;
  const pending = new Map();
  const pageErrors = [];
  // console.error calls, such as errors React caught and logged.
  const consoleErrors = [];
  ws.addEventListener("message", (e) => {
    const msg = JSON.parse(e.data);
    if (msg.id && pending.has(msg.id)) {
      pending.get(msg.id)(msg);
      pending.delete(msg.id);
    }
    if (msg.method === "Runtime.consoleAPICalled" && msg.params.type === "error") {
      consoleErrors.push(
        String(msg.params.args[0]?.value ?? msg.params.args[0]?.description ?? ""),
      );
    }
    if (msg.method === "Runtime.consoleAPICalled" && process.env.SHOW_CONSOLE) {
      console.log("console:", msg.params.args.map((a) => a.value ?? a.description).join(" "));
    }
    if (msg.method === "Runtime.exceptionThrown") {
      pageErrors.push(msg.params.exceptionDetails?.exception?.description ?? "exception");
    }
  });
  const send = (method, params = {}) =>
    new Promise((done) => {
      const n = ++nextId;
      pending.set(n, done);
      ws.send(JSON.stringify({ id: n, method, params }));
    });

  const results = [];
  const check = (label, ok, detail = "") => {
    results.push({ name: label, ok });
    console.log(`${ok ? "PASS" : "FAIL"}  ${label}${detail ? `  (${detail})` : ""}`);
  };
  const run = async (body) => {
    const r = await send("Runtime.evaluate", {
      expression: `(async () => { ${HELPERS} ${body} })()`,
      awaitPromise: true,
      returnByValue: true,
    });
    if (r.result?.exceptionDetails) {
      return { error: r.result.exceptionDetails.exception?.description ?? "error" };
    }
    return r.result?.result?.value;
  };
  const go = async (path, waitForText) => {
    // Each loaded page has its own time origin, so a new one means the new page is the one we see
    // (the old page can still say "complete" for a moment after navigating).
    const before = await run("return performance.timeOrigin");
    await send("Page.navigate", { url: `${origin}${path}` });
    await waitFor(
      () =>
        run(
          `return performance.timeOrigin !== ${JSON.stringify(before)} && document.readyState === "complete" && !!document.body`,
        ),
      30000,
    );
    await sleep(500);
    if (waitForText) return run(`return waitText(${JSON.stringify(waitForText)}, 10000)`);
    return true;
  };
  const step = async (label, body) => {
    const out = await run(body);
    check(label, out === true, out === true ? "" : JSON.stringify(out));
    return out === true;
  };
  const screenshot = async (file) => {
    const r = await send("Page.captureScreenshot", { format: "png" });
    writeFileSync(join(shots, `${file}.png`), Buffer.from(r.result.data, "base64"));
  };
  const size = (width, height, mobile) =>
    send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile });
  const noSideScroll = () =>
    run("return document.documentElement.scrollWidth <= window.innerWidth + 1");
  /** Calls the API directly, for setting up what the check is not about. */
  const apiCall = async (method, path, body, token) => {
    const response = await fetch(`${apiBase}/api/v1/${path}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Token ${token}` } : {}),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const json = response.status === 204 ? null : await response.json();
    if (!response.ok) throw new Error(`${method} ${path}: ${JSON.stringify(json)}`);
    return json;
  };

  /** Runs Python in the throwaway backend, e.g. to set up packages and payments. */
  const django = (code) => {
    const result = spawnSync(python, ["manage.py", "shell", "-v", "0", "-c", code], {
      cwd: backend,
      env: backendEnv,
      encoding: "utf8",
    });
    if (result.status !== 0) throw new Error(`django: ${result.stderr}`);
    return result.stdout.trim();
  };

  // Mail files hold the message as a mail program receives it: long lines are
  // wrapped with "=" and a literal "=" is written "=3D".
  const decodeQuotedPrintable = (text) =>
    text
      .replace(/=\r?\n/g, "")
      .replace(/=([0-9A-F]{2})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));

  /** The text of the emails sent so far, oldest first. */
  const emails = () => {
    const folder = join(work, "mail");
    if (!existsSync(folder)) return [];
    return readdirSync(folder)
      .sort()
      .map((f) => decodeQuotedPrintable(readFileSync(join(folder, f), "utf8")));
  };

  async function finish() {
    ws.close();
    chrome.kill();
    app.kill();
    api.kill();
    await sleep(500);
    rmSync(work, { recursive: true, force: true, maxRetries: 3 });
    const failed = results.filter((r) => !r.ok);
    console.log(
      `\n${results.length - failed.length}/${results.length} checks passed. Screenshots: ${shots}`,
    );
    process.exit(failed.length ? 1 : 0);
  }

  await send("Page.enable");
  await send("Runtime.enable");
  await send("DOM.enable");

  return {
    backend,
    work,
    origin,
    send,
    run,
    go,
    step,
    check,
    screenshot,
    size,
    noSideScroll,
    apiCall,
    django,
    pageErrors,
    consoleErrors,
    emails,
    finish,
  };
}
