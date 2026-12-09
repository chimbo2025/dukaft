// End-to-end check of real profit (docs/11-stock-follow-ups.md, task 8), in
// headless Chrome against a real backend: the web overview and a linked
// phone's reports both show the same real profit next to the estimate, with
// how many sales were left out. Screenshots go to .output/real-profit-check.
//
// Run with: npm run build:node && npm run check:real-profit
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
} = await startStack({ name: "real-profit-check", port: 4408, debugPort: 9341 });

const OWNER = { email: "mama.fatma@example.com", password: "duka-salama-2026" };

try {
  const owner = await apiCall("POST", "auth/signup", {
    name: "Mama Fatma",
    ...OWNER,
    shop: { name: "Duka la Mama Fatma", location: "Mwanakwerekwe", openingCash: 50000 },
  });
  const shopId = owner.shops[0].id;
  await apiCall("PATCH", `shops/${shopId}`, { margin: 20 }, owner.token);
  const sukari = await apiCall(
    "POST",
    `shops/${shopId}/products`,
    { name: "Sukari kilo 1", price: 3000, cost: 2500 },
    owner.token,
  );
  const today = django("from config.api import shop_today; print(shop_today())");
  const add = (body) =>
    apiCall("POST", `shops/${shopId}/records`, { businessDate: today, ...body }, owner.token);
  await add({
    type: "sale",
    description: "Sukari kilo 1",
    total: 9000,
    paidCash: 9000,
    paidMobile: 0,
    productId: sukari.id,
    quantity: 3,
  });
  await add({ type: "sale", description: "Mkate", total: 1000, paidCash: 1000, paidMobile: 0 });

  await size(1280, 900, false);
  await go("/web/login", "Ingia kwenye duka lako");
  await step(
    "the owner logs in on the web",
    `fill("Barua pepe", ${JSON.stringify(OWNER.email)}); fill("Nenosiri", ${JSON.stringify(OWNER.password)});
     submit(); return await waitText("Muhtasari");`,
  );
  await go("/web", "Faida halisi");
  await step(
    "the overview shows 9,000 - 3 x 2,500 = 1,500, with one sale left out",
    `const t = document.body.innerText;
     return (t.includes("TSh 1,500") && t.includes("Kutoka mauzo 1 ya bidhaa") && t.includes("Mauzo 1 hayajahesabiwa")) || t.slice(t.indexOf("Faida halisi"), t.indexOf("Faida halisi") + 300);`,
  );
  await step(
    "the estimate is still there",
    `return document.body.innerText.includes("Faida (makadirio)");`,
  );
  await screenshot("01-web");

  await run(`localStorage.clear(); return true;`);
  await size(390, 844, true);
  await go("/", "Tayari una duka mtandaoni? Ingia");
  await step(
    "the owner links a new phone",
    `click("Tayari una duka mtandaoni? Ingia"); await sleep(200);
     fill("Barua pepe", ${JSON.stringify(OWNER.email)}); fill("Nenosiri", ${JSON.stringify(OWNER.password)});
     submit(); return await waitText("Duka la Mama Fatma", 15000);`,
  );
  await go("/reports", "Faida halisi");
  await step(
    "the phone's reports show the same figure",
    `const t = document.body.innerText;
     return (t.includes("TSh 1,500") && t.includes("Kutoka mauzo 1 ya bidhaa") && t.includes("Mauzo 1 hayajahesabiwa")) || t.slice(t.indexOf("Faida halisi"), t.indexOf("Faida halisi") + 300);`,
  );
  await run(
    `document.getElementById("real-profit")?.scrollIntoView({ block: "center" }); await sleep(300); return true;`,
  );
  await screenshot("02-phone");

  check("no page errors", pageErrors.length === 0, pageErrors.join("; "));
  check("no console errors", consoleErrors.length === 0, consoleErrors.join("; "));
} finally {
  await finish();
}
