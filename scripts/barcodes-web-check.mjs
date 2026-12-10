// End-to-end check of barcodes on the web (docs/13-barcodes.md, task 4), in
// headless Chrome against a real backend: the owner gives a product a code, a
// second product with the same code is refused, typing the code (as a handheld
// scanner does) picks the product in a stock purchase, and a phone linked to
// the shop finds the same product by that code. Screenshots go to
// .output/barcodes-web-check.
//
// Run with: npm run build:node && npm run check:barcodes-web
import { startStack } from "./lib/stack.mjs";

const { go, step, check, screenshot, size, run, apiCall, pageErrors, consoleErrors, finish } =
  await startStack({ name: "barcodes-web-check", port: 4412, debugPort: 9345 });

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
  const serverProducts = async () =>
    (await apiCall("GET", `shops/${shopId}/products?archived=1`, undefined, owner.token)).products;

  await desktop();
  await go("/web/login", "Ingia kwenye duka lako");
  await step(
    "the owner logs in on the web",
    `fill("Barua pepe", ${JSON.stringify(OWNER.email)}); fill("Nenosiri", ${JSON.stringify(OWNER.password)});
     submit(); return await waitText("Muhtasari");`,
  );
  await go("/web/products", "Bidhaa");
  await step(
    "the owner adds a product with a code",
    `click("Bidhaa mpya"); await sleep(300);
     fill("Jina la bidhaa", "Sukari kilo 1"); fill("Bei ya kuuza (si lazima)", "3000");
     fill("Msimbo wa bidhaa (si lazima)", "6001234567890");
     click("Hifadhi", "form button"); await sleep(1200);
     return document.body.innerText.includes("6001234567890");`,
  );
  check(
    "the server has the code",
    (await serverProducts())[0]?.barcode === "6001234567890",
    JSON.stringify((await serverProducts())[0]),
  );
  await step(
    "a second product with the same code is refused",
    `click("Bidhaa mpya"); await sleep(300);
     fill("Jina la bidhaa", "Unga"); fill("Msimbo wa bidhaa (si lazima)", "6001234567890");
     click("Hifadhi", "form button");
     return await waitText("Msimbo huu tayari uko kwenye bidhaa nyingine.");`,
  );
  check("the server still has one product", (await serverProducts()).length === 1);
  await go("/web/records?add=expense", "Ongeza kumbukumbu");
  await step(
    "typing the code and Enter picks the product in a stock purchase",
    `click("Kununua bidhaa"); await sleep(300);
     fill("Tafuta kwa msimbo", "6001234567890");
     input("Tafuta kwa msimbo").dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
     await sleep(400);
     const label = [...document.querySelectorAll("label")].find((l) => l.textContent.includes("Chagua kwenye orodha"));
     const select = document.getElementById(label.htmlFor);
     return select.selectedOptions[0].textContent.includes("Sukari kilo 1") || select.selectedOptions[0].textContent;`,
  );
  await screenshot("01-web-picked");
  await step(
    "an unknown code says so",
    `fill("Tafuta kwa msimbo", "555444");
     input("Tafuta kwa msimbo").dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
     return await waitText("Hakuna bidhaa yenye msimbo 555444.");`,
  );

  await run(`localStorage.clear(); return true;`);
  await phone();
  await go("/", "Tayari una duka mtandaoni? Ingia");
  await step(
    "the owner links a phone",
    `click("Tayari una duka mtandaoni? Ingia"); await sleep(200);
     fill("Barua pepe", ${JSON.stringify(OWNER.email)}); fill("Nenosiri", ${JSON.stringify(OWNER.password)});
     submit(); return await waitText("Duka la Mama Fatma", 15000);`,
  );
  await go("/add?type=sale", "Bei jumla (TSh)");
  await step(
    "the phone finds the product by its code",
    `await waitText("Tafuta kwa msimbo");
     fill("Tafuta kwa msimbo", "6001234567890"); click("Tafuta"); await sleep(400);
     return input("Bidhaa").value === "Sukari kilo 1" || input("Bidhaa").value;`,
  );
  await screenshot("02-phone-found");

  check("no page errors", pageErrors.length === 0, pageErrors.join("; "));
  check("no console errors", consoleErrors.length === 0, consoleErrors.join("; "));
} finally {
  await finish();
}
