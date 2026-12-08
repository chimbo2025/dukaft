// End-to-end check of the pilot app in headless Chrome at phone size (390 px),
// driven through Chrome DevTools Protocol. Runs a shop day the way a shopkeeper
// would: set up, sell, give credit, take a repayment, record expenses, correct
// and void mistakes, close the day, reload, back up and restore. Then takes
// screenshots of the main screens in light and dark mode.
//
// Run with: npm run build:node && npm run check:app
// Screenshots go to .output/app-check (or SCREENSHOT_DIR).
// Set CHROME_PATH if Chrome or Edge is not in a standard location.
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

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

const PORT = 4401;
const DEBUG_PORT = 9334;
const ORIGIN = `http://localhost:${PORT}`;
const shots = resolve(process.env.SCREENSHOT_DIR ?? join(repo, ".output/app-check"));
mkdirSync(shots, { recursive: true });
const downloads = mkdtempSync(join(tmpdir(), "dukaft-downloads-"));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
const check = (name, ok, detail = "") => {
  results.push({ name, ok });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
};
async function waitFor(fn, ms = 15000) {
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

const server = spawn(process.execPath, [join(repo, ".output/server/index.mjs")], {
  env: { ...process.env, PORT: String(PORT), HOST: "127.0.0.1" },
  stdio: "ignore",
});
await waitFor(() => fetch(ORIGIN).then((r) => r.ok));

const profile = mkdtempSync(join(tmpdir(), "dukaft-chrome-"));
const chrome = spawn(
  chromePath,
  [
    "--headless=new",
    `--remote-debugging-port=${DEBUG_PORT}`,
    `--user-data-dir=${profile}`,
    "--no-first-run",
    "--lang=sw",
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

// Helpers available inside the page. Inputs are found by their visible label,
// buttons and links by their visible text, as a person would find them.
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
    return document.getElementById(l.htmlFor) || l.querySelector("input");
  };
  const type = (el, value) => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
    setter.call(el, value);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  };
  const fill = (label, value) => type(input(label), value);
  const waitText = async (t, ms = 5000) => {
    for (let i = 0; i < ms / 100; i++) {
      if (document.body.innerText.includes(t)) return true;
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
  await sleep(600); // let React hydrate and the ledger load
  if (waitForText) await run(`return waitText(${JSON.stringify(waitForText)}, 8000)`);
};
const bodyText = () => run("return document.body.innerText");
const has = async (t) => ((await bodyText()) ?? "").includes(t);
/** Runs steps in the page; passes when they return true. */
const step = async (name, body) => {
  const out = await run(body);
  check(name, out === true, out === true ? "" : JSON.stringify(out));
  return out === true;
};
// FULL_PAGE=1 captures whole screens instead of the phone viewport.
const screenshot = async (name) => {
  const options = { format: "png" };
  if (process.env.FULL_PAGE) {
    const { result } = await send("Page.getLayoutMetrics");
    const height = Math.ceil(result.cssContentSize.height);
    Object.assign(options, {
      captureBeyondViewport: true,
      clip: { x: 0, y: 0, width: 390, height, scale: 1 },
    });
  }
  const r = await send("Page.captureScreenshot", options);
  writeFileSync(join(shots, `${name}.png`), Buffer.from(r.result.data, "base64"));
};

await send("Page.enable");
await send("Runtime.enable");
await send("Emulation.setDeviceMetricsOverride", {
  width: 390,
  height: 844,
  deviceScaleFactor: 2,
  mobile: true,
});
await send("Emulation.setEmulatedMedia", {
  features: [{ name: "prefers-color-scheme", value: "light" }],
});
await send("Browser.setDownloadBehavior", { behavior: "allow", downloadPath: downloads });

const saved = `return await waitText("Imehifadhiwa");`;

try {
  // Task 4 and 10: first run, setup with opening cash.
  await go("/", "Karibu dukaLedger");
  check("page language is Swahili", (await run("return document.documentElement.lang")) === "sw");
  await screenshot("01-setup-light");
  await step(
    "setup: a shop without a name is refused",
    `click("Anza"); return await waitText("Andika jina la duka.");`,
  );
  await step(
    "setup: shop created with opening cash",
    `fill("Jina la duka", "Duka la Majaribio");
     fill("Pesa taslimu iliyopo kwenye droo sasa", "50000");
     click("Anza");
     return await waitText("Kumbukumbu za karibuni", 8000);`,
  );

  // Task 5: sales.
  await go("/add?type=sale", "Bei jumla (TSh)");
  await step(
    "sale: missing item and amount are explained",
    `click("Hifadhi", "button[type=submit]");
     return (await waitText("Andika bidhaa.")) && (await waitText("Andika kiasi."));`,
  );
  await step(
    "sale: cash sale saved",
    `fill("Bidhaa", "Mkate"); fill("Bei jumla (TSh)", "1500");
     click("Hifadhi", "button[type=submit]"); ${saved}`,
  );
  await step(
    "sale: form clears and offers the item as a quick pick",
    `await sleep(300);
     return input("Bidhaa").value === "" && !!find("button", "Mkate");`,
  );

  // Task 6: credit and customers.
  await go("/add?type=sale", "Bei jumla (TSh)");
  await step(
    "credit sale: new customer added inline and sale saved",
    `fill("Bidhaa", "Mchele 5kg"); fill("Bei jumla (TSh)", "10000");
     click("Mkopo", "[role=radio]"); await sleep(200);
     fill("Chagua mteja", "Juma Ali"); await sleep(200);
     click("Mteja mpya"); await sleep(400);
     if (!(await waitText("Juma Ali"))) return "customer not selected";
     click("Hifadhi", "button[type=submit]"); ${saved}`,
  );
  await go("/add?type=repayment", "Kiasi (TSh)");
  await step(
    "repayment: debtor chosen and part payment saved",
    `click("Juma Ali"); await sleep(300);
     if (!(await waitText("Anadaiwa TSh 10,000"))) return "balance not shown";
     fill("Kiasi (TSh)", "4000"); click("Hifadhi", "button[type=submit]"); ${saved}`,
  );
  await go("/add?type=repayment", "Kiasi (TSh)");
  await step(
    "repayment: more than owed is refused",
    `click("Juma Ali"); await sleep(300);
     fill("Kiasi (TSh)", "7000"); click("Hifadhi", "button[type=submit]");
     await sleep(500);
     return !!document.querySelector("[role=alert]") && !document.body.innerText.includes("Imehifadhiwa");`,
  );
  await go("/customers", "Juma Ali");
  check("customers: balance shows what is still owed", await has("TSh 6,000"));
  await screenshot("04-customers-light");
  await step(
    "customer page: history and pay-debt action",
    `click("Juma Ali", "a"); return (await waitText("Historia")) && (await waitText("Lipa deni"));`,
  );
  await screenshot("05-customer-light");

  // Task 7: expenses, household and transfers.
  await go("/add?type=expense", "Aina");
  await step(
    "expense saved",
    `fill("Maelezo", "Umeme (LUKU)"); fill("Kiasi (TSh)", "2000");
     click("Hifadhi", "button[type=submit]"); ${saved}`,
  );
  await go("/add?type=household", "Umechukua");
  await step(
    "household withdrawal saved",
    `fill("Maelezo", "Chakula cha nyumbani"); fill("Kiasi (TSh)", "3000");
     click("Hifadhi", "button[type=submit]"); ${saved}`,
  );
  await go("/add?type=transfer", "Kutoka wapi");
  await step(
    "transfer cash to mobile saved",
    `fill("Kiasi (TSh)", "5000"); click("Hifadhi", "button[type=submit]"); ${saved}`,
  );

  // Task 8: records list, correcting and voiding.
  await go("/records", "Kumbukumbu zote za duka");
  check("records: all entries listed", (await has("Umeme (LUKU)")) && (await has("Mchele 5kg")));
  await step(
    "records: filter chips narrow the list",
    `click("Matumizi", "[role=radio]"); await sleep(400);
     const t = document.body.innerText;
     return t.includes("Umeme (LUKU)") && !t.includes("Mchele 5kg");`,
  );
  await step(
    "records: search finds a customer's entries",
    `click("Zote", "[role=radio]"); await sleep(200);
     type(document.querySelector("input[type=search], input[placeholder*='Tafuta']"), "juma");
     await sleep(400);
     const t = document.body.innerText;
     return t.includes("Mchele 5kg") && !t.includes("Umeme (LUKU)");`,
  );
  await screenshot("06-records-light");

  // Correct the bread sale from 1,500 to 2,000.
  await go("/records", "Mkate");
  await step(
    "correct: opens the sale form filled in",
    `click("Mkate", "a"); await waitText("Rekebisha");
     click("Rekebisha", "a");
     if (!(await waitText("Unarekebisha kumbukumbu"))) return "no correcting notice";
     return input("Bidhaa").value === "Mkate";`,
  );
  await step(
    "correct: replacement saved and linked to the original",
    `fill("Bei jumla (TSh)", "2000"); click("Hifadhi", "button[type=submit]");
     return await waitText("Inarekebisha", 8000);`,
  );
  await step(
    "correct: the original shows as voided",
    `click("Inarekebisha", "a");
     return (await waitText("Imefutwa")) && (await waitText("Imechukuliwa nafasi na"));`,
  );

  // Void the electricity expense.
  await go("/records", "Umeme (LUKU)");
  await step(
    "void: a reason is required",
    `click("Umeme (LUKU)", "a"); await waitText("Futa kumbukumbu");
     click("Futa kumbukumbu", "button"); await waitText("Futa kumbukumbu hii?");
     const dialog = document.querySelector("[role=alertdialog]");
     [...dialog.querySelectorAll("button")].find((b) => b.textContent.includes("Futa kumbukumbu")).click();
     return await waitText("Andika sababu.");`,
  );
  await step(
    "void: voided with reason",
    `const dialog = document.querySelector("[role=alertdialog]");
     type(dialog.querySelector("input"), "Niliandika mara mbili");
     [...dialog.querySelectorAll("button")].find((b) => b.textContent.includes("Futa kumbukumbu")).click();
     return (await waitText("Sababu: Niliandika mara mbili"));`,
  );
  await screenshot("11-record-light");
  await go("/records", "Kumbukumbu zote za duka");
  check("records: voided entries hidden by default", !(await has("Umeme (LUKU)")));

  // Task 9: closing. Expected cash:
  // 50,000 opening + 2,000 bread + 4,000 repayment − 3,000 household − 5,000 transfer = 48,000.
  await go("/closing", "Pesa inayotarajiwa kwenye droo");
  check("closing: expected cash is 48,000", await has("TSh 48,000"));
  await step(
    "closing: difference shown while counting",
    `fill("Pesa uliyohesabu", "47000"); return await waitText("Imepungua TSh 1,000");`,
  );
  await screenshot("07-closing-light");
  await step(
    "closing: day closed",
    `click("Funga siku", "button[type=submit]"); return (await waitText("Siku hii imeshafungwa", 8000)) || document.body.innerText.slice(0, 600);`,
  );

  // Task 4: data stays after reloading.
  await go("/", "Kumbukumbu za karibuni");
  check(
    "home: shows the day after reload",
    (await has("Siku imefungwa")) && (await has("Mchele 5kg")),
  );
  check("home: today's sales are 12,000", await has("TSh 12,000"));
  await screenshot("02-home-light");

  // Task 11: reports.
  await go("/reports", "Bidhaa 5 zinazouzwa zaidi");
  check("reports: top items list today's sales", (await has("Mchele 5kg")) && (await has("Mkate")));
  await screenshot("08-reports-light");

  // Task 10: backup and restore.
  await go("/settings", "Pakua nakala");
  await step("backup: file downloaded", `click("Pakua nakala"); return true;`);
  const file = await waitFor(() => {
    const f = readdirSync(downloads).find((n) => n.endsWith(".json"));
    return f ? join(downloads, f) : null;
  });
  check("backup: file is on disk", !!file, file ?? "");
  await go("/add?type=sale", "Bei jumla (TSh)");
  await step(
    "after backup: one more sale",
    `fill("Bidhaa", "Soda"); fill("Bei jumla (TSh)", "1000");
     click("Hifadhi", "button[type=submit]"); ${saved}`,
  );
  await go("/", "Kumbukumbu za karibuni");
  check("after backup: home shows the extra sale", await has("TSh 13,000"));
  await go("/settings", "Rudisha kutoka nakala");
  const doc = await send("DOM.getDocument");
  const node = await send("DOM.querySelector", {
    nodeId: doc.result.root.nodeId,
    selector: "[data-testid=restore-input]",
  });
  await send("DOM.setFileInputFiles", { nodeId: node.result.nodeId, files: [file] });
  await step(
    "restore: asks first and shows what the file holds",
    `return (await waitText("Rudisha nakala hii?")) && (await waitText("Duka la Majaribio"));`,
  );
  await step(
    "restore: data replaced by the backup",
    `const dialog = document.querySelector("[role=alertdialog]");
     [...dialog.querySelectorAll("button")].find((b) => b.textContent.includes("Rudisha")).click();
     return await waitText("Nakala imerudishwa");`,
  );
  await go("/", "Kumbukumbu za karibuni");
  check(
    "restore: home totals match the backup",
    (await has("TSh 12,000")) && (await has("TSh 48,000")) && (await has("TSh 6,000")),
  );
  await go("/records", "Kumbukumbu zote za duka");
  check(
    "restore: the sale made after the backup is gone",
    !(await has("Soda")) && (await has("Mchele 5kg")),
  );
  await go("/settings", "Pakua nakala");
  const bad = join(downloads, "not-a-backup.json");
  writeFileSync(bad, '{"hello":"world"}');
  const doc2 = await send("DOM.getDocument");
  const node2 = await send("DOM.querySelector", {
    nodeId: doc2.result.root.nodeId,
    selector: "[data-testid=restore-input]",
  });
  await send("DOM.setFileInputFiles", { nodeId: node2.result.nodeId, files: [bad] });
  check(
    "restore: broken file message",
    !!(await run(`return await waitText("Faili hili si nakala ya dukaLedger")`)),
  );
  await screenshot("09-settings-light");

  // Remaining light screenshots.
  await go("/add", "Chagua unachotaka kuandika");
  await screenshot("03-add-light");
  await go("/add?type=sale", "Bei jumla (TSh)");
  await screenshot("03b-sale-light");

  // Dark mode: chosen in settings, kept after reload.
  await go("/settings", "Mwonekano");
  await step("theme: dark chosen in settings", `click("Giza", "[role=radio]"); return true;`);
  await go("/", "Kumbukumbu za karibuni");
  check(
    "theme: dark kept after reload",
    !!(await run("return document.documentElement.classList.contains('dark')")),
  );
  for (const [path, name, t, open] of [
    ["/", "02-home-dark", "Kumbukumbu za karibuni"],
    ["/add", "03-add-dark", "Chagua unachotaka kuandika"],
    ["/add?type=sale", "03b-sale-dark", "Bei jumla (TSh)"],
    ["/customers", "04-customers-dark", "Juma Ali"],
    ["/records", "06-records-dark", "Kumbukumbu zote za duka"],
    ["/closing", "07-closing-dark", "Siku hii imeshafungwa"],
    ["/reports", "08-reports-dark", "Bidhaa 5 zinazouzwa zaidi"],
    ["/settings", "09-settings-dark", "Mwonekano"],
    ["/customers", "05-customer-dark", "Juma Ali", "Juma Ali"],
  ]) {
    await go(path, t);
    if (open) await run(`click(${JSON.stringify(open)}, "a"); return await waitText("Historia");`);
    await screenshot(name);
  }

  // Layout: nothing wider than the phone screen.
  for (const path of ["/", "/add?type=sale", "/records", "/customers", "/closing", "/reports"]) {
    await go(path);
    const wide = await run("return document.documentElement.scrollWidth");
    check(`layout: ${path} fits 390 px`, wide <= 390, `scrollWidth ${wide}`);
  }

  // Sample shop on a fresh start: clear data and try the demo.
  await run(`indexedDB.deleteDatabase("dukaft"); return true;`);
  await go("/", "Jaribu kwa mfano");
  await step(
    "demo: sample shop starts with a banner",
    `click("Jaribu kwa mfano"); return await waitText("Huu ni mfano", 8000);`,
  );
  await screenshot("10-demo-dark");

  check("no uncaught errors in the page", pageErrors.length === 0, pageErrors.join(" | "));
} finally {
  ws.close();
  chrome.kill();
  server.kill();
}

const failed = results.filter((r) => !r.ok).length;
console.log(`Screenshots: ${shots}`);
console.log(failed ? `${failed} check(s) failed` : `All ${results.length} checks passed`);
process.exit(failed ? 1 : 0);
