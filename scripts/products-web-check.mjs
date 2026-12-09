// End-to-end check of the web's product page (docs/10-products.md, task 5), in
// headless Chrome against a real backend: the owner adds and changes a product
// on the web, it shows on a phone linked to the same shop, and an employee
// sees the list but has no way to change it. Screenshots go to
// .output/products-web-check.
//
// Run with: npm run build:node && npm run check:products-web
import { startStack } from "./lib/stack.mjs";

const { go, step, check, screenshot, size, run, apiCall, pageErrors, consoleErrors, finish } =
  await startStack({ name: "products-web-check", port: 4405, debugPort: 9338 });

const OWNER = { email: "mama.fatma@example.com", password: "duka-salama-2026" };
const EMPLOYEE = { email: "juma@example.com", password: "mfanyakazi-2026" };
const desktop = () => size(1280, 900, false);
const phone = () => size(390, 844, true);
const login = (who) =>
  `fill("Barua pepe", ${JSON.stringify(who.email)}); fill("Nenosiri", ${JSON.stringify(who.password)});
   submit(); return await waitText("Muhtasari") || await waitText("Kumbukumbu");`;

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
  const serverProducts = async () =>
    (await apiCall("GET", `shops/${shopId}/products?archived=1`, undefined, owner.token)).products;

  await desktop();
  await go("/web/login", "Ingia kwenye duka lako");
  await step("the owner logs in on the web", login(OWNER));
  await go("/web/products", "Bidhaa");
  await step("the page starts empty", `return await waitText("Bado hakuna bidhaa");`);
  await step(
    "the owner adds a product",
    `click("Bidhaa mpya"); await sleep(300);
     fill("Jina la bidhaa", "Sukari kilo 1"); fill("Bei ya kuuza (si lazima)", "3000");
     click("Ndiyo"); await sleep(200); fill("Zilizopo sasa", "12");
     click("Hifadhi", "form button"); await sleep(1200);
     return document.body.innerText.includes("Sukari kilo 1");`,
  );
  const first = (await serverProducts())[0];
  check(
    "the server has it, with its price and stock",
    first?.name === "Sukari kilo 1" &&
      first.price === 3000 &&
      first.openingStock === 12 &&
      first.trackStock,
    JSON.stringify(first),
  );
  await screenshot("01-web-list");
  await step(
    "the owner changes the price",
    `click("Sukari kilo 1"); await sleep(400);
     fill("Bei ya kuuza (si lazima)", "3200"); click("Hifadhi", "form button"); await sleep(1200);
     return document.body.innerText.includes("3,200");`,
  );
  check("the server has the new price", (await serverProducts())[0]?.price === 3200);
  await step(
    "the owner sets a warning level of 20; 12 left is low",
    `click("Sukari kilo 1"); await sleep(400);
     fill("Nionye zikibaki (si lazima)", "20"); click("kilo", "button"); await sleep(200); click("Hifadhi", "form button"); await sleep(1200);
     return document.body.innerText.includes("Bidhaa 1 zinaisha");`,
  );
  check(
    "the server has the level and the unit",
    (await serverProducts())[0]?.lowStockAt === 20 && (await serverProducts())[0]?.unit === "kilo",
  );
  await step(
    "an empty name is refused",
    `click("Bidhaa mpya"); await sleep(300); click("Hifadhi", "form button");
     return await waitText("Andika jina la bidhaa.");`,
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
  await go("/products", "Bidhaa");
  await step(
    "the product made on the web shows on the phone",
    `return await waitText("Sukari kilo 1", 15000) && document.body.innerText.includes("3,200");`,
  );
  await step(
    "the warning shows on the phone too",
    `return await waitText("Bidhaa 1 zinaisha") && document.body.innerText.includes("Zilizobaki: 12 kilo");`,
  );
  await screenshot("02-phone-list");
  await step(
    "a product added on the phone reaches the server",
    `click("Bidhaa mpya"); await sleep(300);
     fill("Jina la bidhaa", "Mchele kilo 1"); click("Hifadhi", "form button"); await sleep(1500);
     return document.body.innerText.includes("Mchele kilo 1");`,
  );
  let reached = false;
  for (let i = 0; i < 20 && !reached; i++) {
    reached = (await serverProducts()).some((p) => p.name === "Mchele kilo 1");
    if (!reached) await run(`await sleep(1000); return true;`);
  }
  check("the server received it", reached);

  await run(`localStorage.clear(); return true;`);
  await desktop();
  await go("/web/login", "Ingia kwenye duka lako");
  await step("the employee logs in on the web", login(EMPLOYEE));
  await go("/web/products", "Bidhaa");
  await step(
    "the employee sees the list but no way to change it",
    `await waitText("Sukari kilo 1");
     return !document.body.innerText.includes("Bidhaa mpya") && document.body.innerText.includes("Mmiliki au meneja");`,
  );
  await screenshot("03-employee");

  check("no page errors", pageErrors.length === 0, pageErrors.join("; "));
  check("no console errors", consoleErrors.length === 0, consoleErrors.join("; "));
} finally {
  await finish();
}
