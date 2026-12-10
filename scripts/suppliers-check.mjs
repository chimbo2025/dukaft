// End-to-end check of suppliers and buying on credit (docs/12-units-and-suppliers.md,
// task 8), in headless Chrome against a real backend. On a linked phone: add a
// supplier, buy stock with part of it not paid yet, see what is owed, pay part by
// mobile money, see the debt go down and the cash figure follow, then send it all
// and see the server's figures match. Screenshots go to .output/suppliers-check.
//
// Run with: npm run build:node && npm run check:suppliers
import { startStack } from "./lib/stack.mjs";

const { go, step, check, screenshot, size, run, apiCall, pageErrors, consoleErrors, finish } =
  await startStack({ name: "suppliers-check", port: 4409, debugPort: 9342 });

const OWNER = { email: "mama.fatma@example.com", password: "duka-salama-2026" };
const phone = () => size(390, 844, true);

try {
  const owner = await apiCall("POST", "auth/signup", {
    name: "Mama Fatma",
    ...OWNER,
    shop: { name: "Duka la Mama Fatma", location: "Mwanakwerekwe", openingCash: 50000 },
  });
  const shopId = owner.shops[0].id;
  const syncNow = `click("Tuma sasa"); return await waitText("Kila kitu kimetumwa.", 15000);`;

  await phone();
  await go("/", "Tayari una duka mtandaoni? Ingia");
  await step(
    "the owner links a new phone",
    `click("Tayari una duka mtandaoni? Ingia"); await sleep(200);
     fill("Barua pepe", ${JSON.stringify(OWNER.email)}); fill("Nenosiri", ${JSON.stringify(OWNER.password)});
     submit(); return await waitText("Duka la Mama Fatma", 15000);`,
  );
  await go("/settings", "Wasambazaji");
  await step(
    "settings offers the suppliers page",
    `click("Wasambazaji", "a"); return await waitText("Msambazaji mpya");`,
  );
  await step(
    "a supplier is added",
    `click("Msambazaji mpya", "button"); await sleep(200);
     fill("Jina la msambazaji", "Bakhresa"); click("Hifadhi", "button[type=submit]");
     return await waitText("Huna deni");`,
  );
  await screenshot("01-supplier");

  await go("/add?type=expense", "Aina");
  await step(
    "40,000 of stock is bought, 30,000 not paid yet, 10,000 in cash",
    `click("Kununua bidhaa", "[role=radio]"); await sleep(200);
     fill("Maelezo", "Unga wa ngano"); fill("Kiasi (TSh)", "40000");
     click("Bakhresa", "[role=radio]"); await sleep(200);
     fill("Bado hujalipa (si lazima)", "30000"); await sleep(200);
     click("Hifadhi", "button[type=submit]"); return await waitText("Imehifadhiwa");`,
  );
  await screenshot("02-credit-purchase");
  await go("/suppliers", "Bakhresa");
  await step(
    "the list shows 30,000 owed",
    `return await waitText("Unadaiwa") && document.body.innerText.includes("30,000");`,
  );
  await step(
    "paying part by mobile money from the list",
    `document.querySelector('a[aria-label="Lipa: Bakhresa"]').click(); await waitText("Lipa deni lote");
     fill("Kiasi (TSh)", "5000"); click("Pesa ya simu", "[role=radio]"); await sleep(200);
     click("Hifadhi", "button[type=submit]"); return await waitText("Bakhresa");`,
  );
  await step(
    "the supplier page shows 25,000 owed and the statement",
    `await waitText("Deni lako kwake");
     const t = document.body.innerText;
     return t.includes("25,000") && t.includes("Pesa ya simu") && t.includes("Deni: TSh 30,000") || t;`,
  );
  await screenshot("03-after-payment");
  await go("/closing", "Inatarajiwa");
  await step(
    "expected cash is 40,000 (50,000 - 10,000 paid in cash)",
    `return document.body.innerText.includes("40,000") || document.body.innerText;`,
  );

  await go("/settings", "Imeunganishwa");
  await step("the phone sends everything", syncNow);
  const list = await apiCall("GET", `shops/${shopId}/suppliers`, undefined, owner.token);
  check(
    "the server owes the supplier 25,000",
    list.suppliers.length === 1 && list.suppliers[0].owed === 25000 && list.totalOwed === 25000,
    JSON.stringify(list),
  );
  const summary = await apiCall("GET", `shops/${shopId}/summary`, undefined, owner.token);
  check(
    "the server's summary agrees",
    summary.suppliersOwed?.total === 25000,
    JSON.stringify(summary.suppliersOwed),
  );

  check("no page errors", pageErrors.length === 0, pageErrors.join("; "));
  check("no console errors", consoleErrors.length === 0, consoleErrors.join("; "));
} finally {
  await finish();
}
