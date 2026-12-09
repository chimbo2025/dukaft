// End-to-end check of the estimated profit (docs/01-data-model.md, "Profit"),
// in headless Chrome against a real backend. On the web, the owner sets the
// shop's margin and the overview shows the estimate with how it was worked
// out; a manager sees it but cannot change the margin. A linked phone gets
// the margin, its reports show the same estimate, and a margin changed on
// the phone reaches the server. Screenshots go to .output/profit-check.
//
// Needs the backend and a Node build: see scripts/lib/stack.mjs.
//
// Run with: npm run build:node && npm run check:profit
import { startStack } from "./lib/stack.mjs";

const {
  go,
  step,
  check,
  screenshot,
  size,
  run,
  apiCall,
  django,
  pageErrors,
  consoleErrors,
  finish,
} = await startStack({ name: "profit-check", port: 4403, debugPort: 9336 });

const OWNER = { email: "mama.fatma@example.com", password: "duka-salama-2026" };
const MANAGER = { email: "zuhura@example.com", password: "meneja-mzuri-2026" };
const MARGIN = "Asilimia ya faida (si lazima)";
const desktop = () => size(1280, 900, false);
const phone = () => size(390, 844, true);
const login = (who) =>
  `fill("Barua pepe", ${JSON.stringify(who.email)}); fill("Nenosiri", ${JSON.stringify(who.password)});
   submit(); return await waitText("Muhtasari");`;
/** Submits the form that holds the margin field (Settings has more than one form). */
const saveMargin = (value) =>
  `fill(${JSON.stringify(MARGIN)}, ${JSON.stringify(value)});
   input(${JSON.stringify(MARGIN)}).closest("form").requestSubmit();
   await sleep(1500); return true;`;
const shopMargin = async (shopId, token) =>
  (await apiCall("GET", `shops/${shopId}`, undefined, token)).margin;

try {
  const owner = await apiCall("POST", "auth/signup", {
    name: "Mama Fatma",
    ...OWNER,
    shop: { name: "Duka la Mama Fatma", location: "Mwanakwerekwe", openingCash: 50000 },
  });
  const shopId = owner.shops[0].id;
  await apiCall(
    "POST",
    `shops/${shopId}/staff`,
    { role: "manager", name: "Zuhura", ...MANAGER },
    owner.token,
  );
  const today = django("from config.api import shop_today; print(shop_today())");
  const add = (body) =>
    apiCall("POST", `shops/${shopId}/records`, { businessDate: today, ...body }, owner.token);
  await add({
    type: "sale",
    description: "Mchele",
    total: 100000,
    paidCash: 100000,
    paidMobile: 0,
  });
  for (const [category, amount] of [
    ["running", 5000],
    ["stock", 30000],
  ]) {
    await add({ type: "expense", description: category, amount, method: "cash", category });
  }

  await desktop();
  await go("/web/login", "Ingia kwenye duka lako");
  await step("the owner logs in on the web", login(OWNER));
  await go("/web", "Muhtasari");
  await step(
    "without a margin the overview says where to set it",
    `return await waitText("Weka asilimia ya faida yako kwenye Mipangilio");`,
  );
  await go("/web/settings", MARGIN);
  await step("the owner sets a margin of 20%", saveMargin("20"));
  check("the server has it", (await shopMargin(shopId, owner.token)) === 20);
  await go("/web", "Faida (makadirio)");
  await step(
    "the overview shows 100,000 × 20% − 5,000 = 15,000, stock left out",
    `const page = document.body.innerText;
     return page.includes("Mauzo × 20%") && page.includes("TSh 20,000") && page.includes("TSh 15,000") ||
       page.slice(page.indexOf("Faida"), page.indexOf("Faida") + 200);`,
  );
  await screenshot("01-web-overview");

  await run(`localStorage.clear(); return true;`);
  await go("/web/login", "Ingia kwenye duka lako");
  await step("the manager logs in", login(MANAGER));
  await go("/web", "Faida (makadirio)");
  check(
    "the manager sees the estimate",
    await run(`return document.body.innerText.includes("TSh 15,000")`),
  );
  await go("/web/settings", "Mipangilio");
  check(
    "the manager has no margin field",
    await run(`return !document.body.innerText.includes(${JSON.stringify(MARGIN)})`),
  );
  await run(`localStorage.clear(); return true;`);

  await phone();
  await go("/", "Tayari una duka mtandaoni? Ingia");
  await step(
    "the owner links a new phone",
    `click("Tayari una duka mtandaoni? Ingia"); await sleep(200);
     fill("Barua pepe", ${JSON.stringify(OWNER.email)}); fill("Nenosiri", ${JSON.stringify(OWNER.password)});
     submit(); return await waitText("Duka la Mama Fatma", 15000);`,
  );
  await go("/reports", "Faida (makadirio)");
  await step(
    "the phone's reports show the same estimate",
    `const page = document.body.innerText;
     return page.includes("Mauzo × 20%") && page.includes("TSh 15,000") ||
       page.slice(page.indexOf("Faida"), page.indexOf("Faida") + 200);`,
  );
  await run(
    `document.getElementById("profit")?.scrollIntoView({ block: "center" }); await sleep(300); return true;`,
  );
  await screenshot("02-phone-reports");
  await go("/settings", MARGIN);
  check(
    "the phone's settings show the web's margin",
    (await run(`return input(${JSON.stringify(MARGIN)}).value`)) === "20",
  );
  await step("the owner changes it to 10% on the phone", saveMargin("10"));
  check(
    "the phone keeps it",
    (
      await run(
        `return JSON.stringify([...document.querySelectorAll("input")].map((i) => i.value))`,
      )
    ).includes('"10"'),
  );
  await step(
    "the phone sends it",
    `click("Tuma sasa"); return await waitText("Kila kitu kimetumwa.", 15000);`,
  );
  const summary = await apiCall(
    "GET",
    `shops/${shopId}/summary?from=${today}&to=${today}`,
    undefined,
    owner.token,
  );
  check(
    "the server has the phone's margin and estimate",
    summary.margin === 10 && summary.total.estimatedProfit === 5000,
    JSON.stringify({ margin: summary.margin, profit: summary.total.estimatedProfit }),
  );
  await go("/reports", "Faida (makadirio)");
  check(
    "the phone's reports follow",
    await run(`return document.body.innerText.includes("TSh 5,000")`),
  );

  check("no uncaught page errors", pageErrors.length === 0, pageErrors.join(" | "));
  check(
    "no errors logged in the console",
    consoleErrors.length === 0,
    consoleErrors.slice(0, 3).join(" | "),
  );
} catch (error) {
  check("the check ran to the end", false, String(error));
}
await finish();
