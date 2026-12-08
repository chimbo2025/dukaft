// End-to-end check of the web system (/web) against a real backend, in
// headless Chrome. An owner signs up, records sales, a credit sale with a new
// customer and an expense, voids and corrects records, closes the day, adds
// an employee and imports a phone backup. Then the employee logs in and is
// shown only what an employee may see. Screenshots go to .output/web-check.
//
// Needs the backend next to this repository (../dukaft-backend, or set
// BACKEND_DIR) with its .venv installed, and port 8000 free: the web app
// calls http://localhost:8000/api/v1 unless built with VITE_API_URL.
//
// Run with: npm run build:node && npm run check:web
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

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

const PORT = 4402;
const API_PORT = 8000;
const DEBUG_PORT = 9335;
const ORIGIN = `http://localhost:${PORT}`;
const API = `http://localhost:${API_PORT}`;
const shots = resolve(process.env.SCREENSHOT_DIR ?? join(repo, ".output/web-check"));
mkdirSync(shots, { recursive: true });
const work = mkdtempSync(join(tmpdir(), "dukaft-web-check-"));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
const check = (name, ok, detail = "") => {
  results.push({ name, ok });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
};
async function waitFor(fn, ms = 20000) {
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

if (
  await fetch(`${API}/admin/login/`).then(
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
  SQLITE_FILE: join(work, "web-check.sqlite3"),
  CORS_ALLOWED_ORIGINS: ORIGIN,
  LOGIN_RATE: "100/min",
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
  env: { ...process.env, PORT: String(PORT), HOST: "127.0.0.1" },
  stdio: "ignore",
});
await waitFor(() => fetch(`${API}/admin/login/`).then((r) => r.ok));
await waitFor(() => fetch(ORIGIN).then((r) => r.ok));

// A phone backup made from the backend's copy of the phone's sample shop.
const fixture = JSON.parse(readFileSync(join(backend, "tests/fixtures/parity.json"), "utf8"));
const backupPath = join(work, "dukaledger-backup.json");
writeFileSync(
  backupPath,
  JSON.stringify({
    format: "dukaft-backup",
    version: 1,
    exportedAt: new Date().toISOString(),
    shop: fixture.shop,
    customers: fixture.customers,
    records: fixture.records,
  }),
);

const chrome = spawn(
  chromePath,
  [
    "--headless=new",
    `--remote-debugging-port=${DEBUG_PORT}`,
    `--user-data-dir=${join(work, "chrome")}`,
    "--no-first-run",
    "about:blank",
  ],
  { stdio: "ignore" },
);
await waitFor(() => fetch(`http://127.0.0.1:${DEBUG_PORT}/json/version`).then((r) => r.ok));
const targets = await (await fetch(`http://127.0.0.1:${DEBUG_PORT}/json/list`)).json();
const ws = new WebSocket(targets.find((t) => t.type === "page").webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener("open", r, { once: true }));

let nextId = 0;
const pending = new Map();
const pageErrors = [];
ws.addEventListener("message", (e) => {
  const msg = JSON.parse(e.data);
  if (msg.id && pending.has(msg.id)) {
    pending.get(msg.id)(msg);
    pending.delete(msg.id);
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
  await send("Page.navigate", { url: `${ORIGIN}${path}` });
  await waitFor(() => run("return document.readyState === 'complete'"));
  await sleep(500);
  if (waitForText) return run(`return waitText(${JSON.stringify(waitForText)}, 10000)`);
  return true;
};
const step = async (name, body) => {
  const out = await run(body);
  check(name, out === true, out === true ? "" : JSON.stringify(out));
  return out === true;
};
const screenshot = async (name) => {
  const r = await send("Page.captureScreenshot", { format: "png" });
  writeFileSync(join(shots, `${name}.png`), Buffer.from(r.result.data, "base64"));
};
const size = (width, height, mobile) =>
  send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile });
const noSideScroll = () =>
  run("return document.documentElement.scrollWidth <= window.innerWidth + 1");

await send("Page.enable");
await send("Runtime.enable");
await send("DOM.enable");
await size(1280, 900, false);

const saved = `return await waitText("Imehifadhiwa");`;
const OWNER = { email: "mama.fatma@example.com", password: "duka-salama-2026" };
const EMPLOYEE = { email: "ali@example.com", password: "kazi-njema-2026" };

try {
  check("a logged-out visit goes to the login", await go("/web", "Ingia kwenye duka lako"));
  await step(
    "a wrong password shows a clear message",
    `fill("Barua pepe", "nobody@example.com"); fill("Nenosiri", "wrong-password-1"); submit();
     return await waitText("Barua pepe au nenosiri si sahihi.");`,
  );
  await screenshot("01-login");

  await go("/web/signup", "Fungua akaunti ya duka");
  await step(
    "an owner signs up with a shop",
    `fill("Jina lako", "Mama Fatma"); fill("Barua pepe", ${JSON.stringify(OWNER.email)});
     fill("Nenosiri", ${JSON.stringify(OWNER.password)}); fill("Jina la duka", "Duka la Mama Fatma");
     fill("Mahali", "Mwanakwerekwe"); fill("Pesa taslimu iliyopo kwenye droo sasa", "50000");
     submit(); return await waitText("Siku 7");`,
  );
  await step(
    "the owner sees the overview menu",
    `return !!find("a", "Muhtasari") && !!find("a", "Wafanyakazi");`,
  );

  await go("/web/records?add=sale", "Ongeza kumbukumbu");
  await step(
    "a cash sale is saved",
    `fill("Bidhaa", "Sukari 1kg"); fill("Bei jumla (TSh)", "3000"); submit(); ${saved}`,
  );
  await go("/web/records?add=sale", "Ongeza kumbukumbu");
  await step(
    "a credit sale needs a customer, who can be added on the spot",
    `fill("Bidhaa", "Mafuta"); fill("Bei jumla (TSh)", "2000"); click("Mkopo");
     await sleep(200); submit();
     if (!(await waitText("Mauzo ya mkopo yanahitaji jina la mteja."))) return "no customer error";
     click("+ Mteja mpya");
     await sleep(200);
     type(document.querySelector('input[aria-label="Jina la mteja"]'), "Juma");
     click("Hifadhi");
     for (let i = 0; i < 50 && !input("Chagua mteja").value; i++) await sleep(100);
     await sleep(200); submit(); ${saved}`,
  );
  await go("/web/records?add=expense", "Ongeza kumbukumbu");
  await step(
    "an expense is saved",
    `fill("Maelezo", "Umeme"); fill("Kiasi (TSh)", "1000"); submit(); ${saved}`,
  );
  await go("/web/records", "Kumbukumbu 3");
  await screenshot("02-records");

  await step(
    "a record is voided with a reason, and shows as voided",
    `find("tr", "Umeme").click();
     if (!(await waitText("Imeandikwa na"))) return "no detail";
     click("Futa kumbukumbu"); await sleep(200);
     fill("Sababu ya kufuta", "Nimekosea"); await sleep(100); submit();
     if (!(await waitText("Imehifadhiwa"))) return "not saved";
     return await waitText("Imefutwa na");`,
  );
  await go("/web/records", "Sukari 1kg");
  await step(
    "a sale is corrected: the old one is voided and the new one saved",
    `find("tr", "Sukari 1kg").click();
     if (!(await waitText("Rekebisha"))) return "no correct button";
     click("Rekebisha"); await sleep(300);
     fill("Bei jumla (TSh)", "3500"); fill("Sababu ya kurekebisha", "Bei"); await sleep(100); submit();
     return await waitText("Imehifadhiwa");`,
  );
  check("the corrected price is listed", await go("/web/records", "TSh 3,500"));

  check("the overview adds up today's sales", await go("/web", "TSh 5,500"));
  await screenshot("03-overview");

  check("the customer owes the credit", await go("/web/customers", "TSh 2,000"));
  await step(
    "the customer's statement opens",
    `click("Juma", "a"); return await waitText("Taarifa ya deni");`,
  );
  await screenshot("04-statement");

  check("the closing page shows expected cash", await go("/web/closing", "TSh 53,500"));
  await step(
    "the day is closed with the counted cash",
    `fill("Pesa uliyohesabu", "53000"); submit(); return await waitText("Siku imefungwa");`,
  );
  await step("the shortfall is shown", `return await waitText("Imepungua TSh 500");`);

  await go("/web/import", "Leta kumbukumbu kutoka simu");
  const fileInput = await send("Runtime.evaluate", {
    expression: "document.querySelector('input[type=file]')",
  });
  await send("DOM.setFileInputFiles", {
    files: [backupPath],
    objectId: fileInput.result.result.objectId,
  });
  await step(
    "a phone backup is imported",
    `await sleep(200); submit(); return await waitText("Zimeletwa: kumbukumbu ${fixture.records.length}, wateja ${fixture.customers.length}.", 20000);`,
  );
  await step(
    "importing it again brings nothing twice",
    `submit(); return await waitText("Zimeletwa: kumbukumbu 0, wateja 0.", 20000);`,
  );

  await go("/web/staff", "Wafanyakazi");
  await step(
    "the owner adds an employee",
    `click("Ongeza mtu"); await sleep(300);
     fill("Jina", "Ali"); fill("Barua pepe", ${JSON.stringify(EMPLOYEE.email)});
     fill("Nenosiri la kwanza", ${JSON.stringify(EMPLOYEE.password)}); submit();
     return await waitText(${JSON.stringify(EMPLOYEE.email)});`,
  );
  await screenshot("05-staff");

  await step(
    "the owner logs out",
    `click("Toka"); return await waitText("Ingia kwenye duka lako");`,
  );
  await step(
    "the employee logs in and lands on today's records",
    `fill("Barua pepe", ${JSON.stringify(EMPLOYEE.email)}); fill("Nenosiri", ${JSON.stringify(EMPLOYEE.password)});
     submit(); return await waitText("Unaona kumbukumbu za leo tu.");`,
  );
  await step(
    "the employee's menu has no overview, staff or import",
    `return !find("a", "Muhtasari") && !find("a", "Wafanyakazi") && !find("a", "Leta kutoka simu");`,
  );
  check(
    "the staff page sends the employee back to records",
    await go("/web/staff", "Unaona kumbukumbu za leo tu."),
  );
  await go("/web/records?add=sale", "Ongeza kumbukumbu");
  await step(
    "the employee records a sale",
    `fill("Bidhaa", "Chumvi"); fill("Bei jumla (TSh)", "500"); submit(); ${saved}`,
  );
  await go("/web/records", "Chumvi");
  await step(
    "the employee cannot void or correct",
    `find("tr", "Chumvi").click();
     if (!(await waitText("Imeandikwa na"))) return "no detail";
     return !find("button", "Rekebisha") && !find("button", "Futa kumbukumbu");`,
  );

  // Phone-sized browser: the same pages fit without sideways scrolling.
  await size(390, 844, true);
  for (const [path, waitText] of [
    ["/web/records", "Chumvi"],
    ["/web/customers", "Juma"],
    ["/web/closing", "Siku imefungwa"],
    ["/web/settings", "Mipangilio"],
  ]) {
    await go(path, waitText);
    check(`${path} fits a 390 px screen`, await noSideScroll());
    await screenshot(`06-phone${path.replace(/\//g, "-")}`);
  }
  await step(
    "the menu opens on a narrow screen",
    `click("", "button[aria-label='Fungua menyu']"); return await waitText("Kumbukumbu");`,
  ).catch(() => {});

  check("no errors in the page", pageErrors.length === 0, pageErrors.slice(0, 3).join(" | "));
} finally {
  ws.close();
  chrome.kill();
  app.kill();
  api.kill();
  await sleep(500);
  rmSync(work, { recursive: true, force: true, maxRetries: 3 });
}

const failed = results.filter((r) => !r.ok);
console.log(
  `\n${results.length - failed.length}/${results.length} checks passed. Screenshots: ${shots}`,
);
process.exit(failed.length ? 1 : 0);
