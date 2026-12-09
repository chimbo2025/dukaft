// End-to-end check of selling and buying a product (docs/10-products.md,
// task 6), in headless Chrome against a real backend. On a linked phone, picking
// a product fills the item and the price, a quantity multiplies it, and the
// sale keeps the product and reaches the server. On the web, a stock purchase
// names a product and the server keeps it. Screenshots go to
// .output/products-sell-check.
//
// Run with: npm run build:node && npm run check:products-sell
import { startStack } from "./lib/stack.mjs";

const { go, step, check, screenshot, size, run, apiCall, pageErrors, consoleErrors, finish } =
  await startStack({ name: "products-sell-check", port: 4406, debugPort: 9339 });

const OWNER = { email: "mama.fatma@example.com", password: "duka-salama-2026" };
const desktop = () => size(1280, 900, false);
const phone = () => size(390, 844, true);

try {
  const owner = await apiCall("POST", "auth/signup", {
    name: "Mama Fatma",
    ...OWNER,
    shop: { name: "Duka la Mama Fatma", location: "Mwanakwerekwe", openingCash: 50000 },
  });
  const shopId = owner.shops[0].id;
  const sukari = await apiCall(
    "POST",
    `shops/${shopId}/products`,
    { name: "Sukari kilo 1", price: 3000, cost: 2500, trackStock: true, openingStock: 12 },
    owner.token,
  );
  const records = async () =>
    (await apiCall("GET", `shops/${shopId}/records`, undefined, owner.token)).records;

  await phone();
  await go("/", "Tayari una duka mtandaoni? Ingia");
  await step(
    "the owner links a new phone",
    `click("Tayari una duka mtandaoni? Ingia"); await sleep(200);
     fill("Barua pepe", ${JSON.stringify(OWNER.email)}); fill("Nenosiri", ${JSON.stringify(OWNER.password)});
     submit(); return await waitText("Duka la Mama Fatma", 15000);`,
  );
  await go("/products", "Sukari kilo 1");
  await go("/add?type=sale", "Bei jumla (TSh)");
  await step(
    "picking a product fills the item and the price",
    `await waitText("Sukari kilo 1");
     click("Sukari kilo 1", "[role=radio]"); await sleep(300);
     return [input("Bidhaa").value, input("Bei jumla (TSh)").value].join("|") === "Sukari kilo 1|3,000" || [input("Bidhaa").value, input("Bei jumla (TSh)").value].join("|");`,
  );
  await step(
    "a quantity of 3 makes the total 9,000",
    `fill("Idadi", "3"); await sleep(300);
     return input("Bei jumla (TSh)").value === "9,000" || input("Bei jumla (TSh)").value;`,
  );
  await screenshot("01-phone-sale");
  await step(
    "the sale is saved",
    `click("Hifadhi", "button[type=submit]"); return await waitText("Imehifadhiwa");`,
  );
  await go("/records", "Sukari kilo 1");
  await step(
    "the record's details name the product and the quantity",
    `click("Sukari kilo 1", "a"); return await waitText("Sukari kilo 1 × 3");`,
  );
  await go("/settings", "Imeunganishwa");
  await step(
    "the phone sends it",
    `click("Tuma sasa"); return await waitText("Kila kitu kimetumwa.", 15000);`,
  );
  const sale = (await records()).find((r) => r.type === "sale");
  check(
    "the server kept the product and quantity",
    sale?.productId === sukari.id && sale.quantity === 3 && sale.total === 9000,
    JSON.stringify(sale),
  );

  await go("/products", "Sukari kilo 1");
  await step(
    "the phone's product list shows 12 - 3 = 9 left",
    `return await waitText("Zilizobaki: 9");`,
  );
  await screenshot("01b-phone-stock");

  await go("/add?type=sale", "Bei jumla (TSh)");
  await step(
    "a quantity of 0 is refused",
    `click("Sukari kilo 1", "[role=radio]"); await sleep(200);
     fill("Idadi", "0"); click("Hifadhi", "button[type=submit]");
     return await waitText("Idadi si sahihi");`,
  );

  await run(`localStorage.clear(); return true;`);
  await desktop();
  await go("/web/login", "Ingia kwenye duka lako");
  await step(
    "the owner logs in on the web",
    `fill("Barua pepe", ${JSON.stringify(OWNER.email)}); fill("Nenosiri", ${JSON.stringify(OWNER.password)});
     submit(); return await waitText("Muhtasari");`,
  );
  await go("/web/records?add=expense", "Ongeza kumbukumbu");
  await step(
    "a stock purchase on the web names a product",
    `click("Kununua bidhaa"); await sleep(300);
     return !![...document.querySelectorAll("label")].find((l) => l.textContent.includes("Chagua kwenye orodha"));`,
  );
  await step(
    "picking the product fills the cost and a quantity of 10 makes 25,000",
    `const label = [...document.querySelectorAll("label")].find((l) => l.textContent.includes("Chagua kwenye orodha"));
     const select = document.getElementById(label.htmlFor);
     select.value = ${JSON.stringify(sukari.id)}; select.dispatchEvent(new Event("change", { bubbles: true }));
     await sleep(300); fill("Idadi", "10"); await sleep(300);
     return input("Kiasi (TSh)").value === "25,000" || input("Kiasi (TSh)").value;`,
  );
  await step("the purchase is saved", `submit(); return await waitText("Imehifadhiwa");`);
  const purchase = (await records()).find((r) => r.type === "expense");
  check(
    "the server kept the purchase's product and quantity",
    purchase?.productId === sukari.id && purchase.quantity === 10 && purchase.amount === 25000,
    JSON.stringify(purchase),
  );
  await screenshot("02-web-purchase");
  await go("/web/products", "Sukari kilo 1");
  await step(
    "the web's product page shows 12 - 3 + 10 = 19 left",
    `await waitText("Sukari kilo 1");
     const row = [...document.querySelectorAll("tr")].find((r) => r.textContent.includes("Sukari kilo 1"));
     return row.lastElementChild.textContent.trim() === "19" || row.textContent;`,
  );
  await screenshot("03-web-stock");

  check("no page errors", pageErrors.length === 0, pageErrors.join("; "));
  check("no console errors", consoleErrors.length === 0, consoleErrors.join("; "));
} finally {
  await finish();
}
