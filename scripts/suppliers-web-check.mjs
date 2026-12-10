// End-to-end check of suppliers on the web (docs/12-units-and-suppliers.md, task 9),
// in headless Chrome against a real backend: the owner adds a supplier, buys stock
// on credit and pays part of it, the page and the overview show what is owed, and
// a phone linked to the same shop shows the same figure. An employee has no
// suppliers page. Screenshots go to .output/suppliers-web-check.
//
// Run with: npm run build:node && npm run check:suppliers-web
import { startStack } from "./lib/stack.mjs";

const { go, step, check, screenshot, size, run, apiCall, pageErrors, consoleErrors, finish } =
  await startStack({ name: "suppliers-web-check", port: 4410, debugPort: 9343 });

const OWNER = { email: "mama.fatma@example.com", password: "duka-salama-2026" };
const EMPLOYEE = { email: "juma@example.com", password: "mfanyakazi-2026" };
const desktop = () => size(1280, 900, false);
const phone = () => size(390, 844, true);
const login = (who) =>
  `fill("Barua pepe", ${JSON.stringify(who.email)}); fill("Nenosiri", ${JSON.stringify(who.password)});
   submit(); return await waitText("Muhtasari") || await waitText("Kumbukumbu");`;
const choose = (label, value) =>
  `const el = input(${JSON.stringify(label)}); type(el, ${JSON.stringify(value)}); el.dispatchEvent(new Event("change", { bubbles: true })); await sleep(200);`;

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
    { role: "employee", name: "Juma", ...EMPLOYEE },
    owner.token,
  );
  const serverSuppliers = async () =>
    apiCall("GET", `shops/${shopId}/suppliers`, undefined, owner.token);

  await desktop();
  await go("/web/login", "Ingia kwenye duka lako");
  await step("the owner logs in on the web", login(OWNER));
  await go("/web/suppliers", "Wasambazaji");
  await step("the page starts empty", `return await waitText("Bado hakuna wasambazaji");`);
  await step(
    "an empty name is refused",
    `click("Msambazaji mpya"); await sleep(300); click("Hifadhi", "form button");
     return await waitText("Andika jina la msambazaji.");`,
  );
  await step(
    "the owner adds a supplier",
    `fill("Jina la msambazaji", "Bakhresa"); click("Hifadhi", "form button"); await sleep(1200);
     return document.body.innerText.includes("Bakhresa");`,
  );
  check("the server has it", (await serverSuppliers()).suppliers[0]?.name === "Bakhresa");

  const supplier = (await serverSuppliers()).suppliers[0];
  await go("/web/records?add=expense", "Ongeza kumbukumbu");
  await step(
    "the owner buys 40,000 of stock, 30,000 not paid yet",
    `click("Kununua bidhaa", "[role=radio]"); await sleep(200);
     fill("Maelezo", "Unga wa ngano"); fill("Kiasi (TSh)", "40000");
     ${choose("Msambazaji (si lazima)", supplier.id)}
     fill("Bado hujalipa (si lazima)", "30000"); await sleep(200);
     submit(); return await waitText("Imehifadhiwa");`,
  );
  check("the server owes 30,000", (await serverSuppliers()).suppliers[0]?.owed === 30000);
  await go("/web/suppliers", "Wasambazaji");
  await step(
    "the page shows 30,000 owed",
    `await waitText("Bakhresa"); return document.body.innerText.includes("30,000");`,
  );
  await screenshot("01-owed");
  await step(
    "the owner pays 5,000 by mobile money from the page",
    `click("Lipa", "button"); await sleep(400);
     fill("Kiasi (TSh)", "5000"); click("Pesa ya simu", "[role=radio]"); await sleep(200);
     submit(); await waitText("Imehifadhiwa"); await sleep(800); return true;`,
  );
  check("the server owes 25,000", (await serverSuppliers()).suppliers[0]?.owed === 25000);
  await go("/web", "Muhtasari");
  await step(
    "the overview shows what is owed to suppliers",
    `await waitText("Unachodaiwa na wasambazaji"); return document.body.innerText.includes("25,000");`,
  );
  await screenshot("02-overview");

  await run(`localStorage.clear(); return true;`);
  await phone();
  await go("/", "Tayari una duka mtandaoni? Ingia");
  await step(
    "the owner links a new phone",
    `click("Tayari una duka mtandaoni? Ingia"); await sleep(200);
     fill("Barua pepe", ${JSON.stringify(OWNER.email)}); fill("Nenosiri", ${JSON.stringify(OWNER.password)});
     submit(); return await waitText("Duka la Mama Fatma", 15000);`,
  );
  await go("/suppliers", "Wasambazaji");
  await step(
    "the phone shows the supplier owed 25,000",
    `await waitText("Bakhresa", 15000); return await waitText("Unadaiwa") && document.body.innerText.includes("25,000");`,
  );
  await screenshot("03-phone");
  await go("/closing", "Inatarajiwa");
  await step(
    "the phone's expected cash is 40,000, like the server's",
    `return document.body.innerText.includes("40,000") || document.body.innerText;`,
  );

  await run(`localStorage.clear(); return true;`);
  await desktop();
  await go("/web/login", "Ingia kwenye duka lako");
  await step("the employee logs in on the web", login(EMPLOYEE));
  await step("the employee has no suppliers page in the menu", `return !find("a", "Wasambazaji");`);

  check("no page errors", pageErrors.length === 0, pageErrors.join("; "));
  check("no console errors", consoleErrors.length === 0, consoleErrors.join("; "));
} finally {
  await finish();
}
