// End-to-end check of counting the shelf (docs/11-stock-follow-ups.md, task 6),
// in headless Chrome against a real backend. On a linked phone: sell a product,
// count the shelf, see the difference and the new stock, void the count and see
// the old figure come back, and the server's figure matches the phone's. On the
// web: the owner counts a product and the page shows it. Screenshots go to
// .output/stock-count-check.
//
// Run with: npm run build:node && npm run check:stock-count
import { startStack } from "./lib/stack.mjs";

const { go, step, check, screenshot, size, run, apiCall, pageErrors, consoleErrors, finish } =
  await startStack({ name: "stock-count-check", port: 4407, debugPort: 9340 });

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
    { name: "Sukari kilo 1", price: 3000, trackStock: true, openingStock: 10 },
    owner.token,
  );
  const serverStock = async () =>
    (await apiCall("GET", `shops/${shopId}/products`, undefined, owner.token)).products[0].stock;
  const syncNow = `click("Tuma sasa"); return await waitText("Kila kitu kimetumwa.", 15000);`;

  await phone();
  await go("/", "Tayari una duka mtandaoni? Ingia");
  await step(
    "the owner links a new phone",
    `click("Tayari una duka mtandaoni? Ingia"); await sleep(200);
     fill("Barua pepe", ${JSON.stringify(OWNER.email)}); fill("Nenosiri", ${JSON.stringify(OWNER.password)});
     submit(); return await waitText("Duka la Mama Fatma", 15000);`,
  );
  await go("/add?type=sale", "Bei jumla (TSh)");
  await step(
    "4 are sold, leaving 6",
    `await waitText("Sukari kilo 1"); click("Sukari kilo 1", "[role=radio]"); await sleep(200);
     fill("Idadi", "4"); click("Hifadhi", "button[type=submit]"); return await waitText("Imehifadhiwa");`,
  );
  await go("/products", "Sukari kilo 1");
  await step(
    "the product list offers to count the shelf",
    `return await waitText("Zilizobaki: 6") && !!find("a", "Hesabu rafu");`,
  );
  await step(
    "the count form shows what is expected",
    `click("Hesabu rafu", "a"); return await waitText("Inatarajiwa: 6");`,
  );
  await step(
    "5 found shows a difference of -1 before saving",
    `click("Sukari kilo 1", "[role=radio]"); await sleep(200);
     fill("Zilizohesabiwa", "5"); await sleep(200);
     return await waitText("Zimepungua 1");`,
  );
  await screenshot("01-count-form");
  await step(
    "the count is saved",
    `click("Hifadhi", "button[type=submit]"); return await waitText("Nyumbani") || true;`,
  );
  await go("/products", "Sukari kilo 1");
  await step("stock is now 5", `return await waitText("Zilizobaki: 5");`);
  await go("/records", "Hesabu ya rafu");
  await step(
    "the count's details show what was found and the difference",
    `click("Hesabu ya rafu", "a"); return await waitText("Zimepungua 1") && document.body.innerText.includes("Sukari kilo 1");`,
  );
  await screenshot("02-count-details");
  await go("/settings", "Imeunganishwa");
  await step("the phone sends it", syncNow);
  check(
    "the server's stock is the phone's 5",
    (await serverStock()) === 5,
    String(await serverStock()),
  );

  await go("/records", "Hesabu ya rafu");
  await step(
    "voiding the count brings back 6",
    `click("Hesabu ya rafu", "a"); await waitText("Futa kumbukumbu");
     click("Futa kumbukumbu", "button"); await waitText("Futa kumbukumbu hii?");
     const dialog = document.querySelector('[role="alertdialog"]');
     fill("Sababu ya kufuta", "Nilihesabu vibaya");
     [...dialog.querySelectorAll("button")].find((b) => b.textContent.includes("Futa kumbukumbu")).click();
     await sleep(600); return true;`,
  );
  await go("/products", "Sukari kilo 1");
  await step("stock is 6 again", `return await waitText("Zilizobaki: 6");`);

  await run(`localStorage.clear(); return true;`);
  await desktop();
  await go("/web/login", "Ingia kwenye duka lako");
  await step(
    "the owner logs in on the web",
    `fill("Barua pepe", ${JSON.stringify(OWNER.email)}); fill("Nenosiri", ${JSON.stringify(OWNER.password)});
     submit(); return await waitText("Muhtasari");`,
  );
  await go("/web/records?add=stockCount", "Ongeza kumbukumbu");
  await step(
    "the owner counts 20 on the web",
    `const label = [...document.querySelectorAll("label")].find((l) => l.textContent.includes("Bidhaa") && document.getElementById(l.htmlFor)?.tagName === "SELECT");
     const select = document.getElementById(label.htmlFor);
     select.value = ${JSON.stringify(sukari.id)}; select.dispatchEvent(new Event("change", { bubbles: true }));
     await sleep(200); fill("Zilizohesabiwa", "20"); submit(); return await waitText("Imehifadhiwa");`,
  );
  check("the server's stock is 20", (await serverStock()) === 20, String(await serverStock()));
  await go("/web/products", "Sukari kilo 1");
  await step(
    "the web's product page shows 20",
    `await waitText("Sukari kilo 1");
     const row = [...document.querySelectorAll("tr")].find((r) => r.textContent.includes("Sukari kilo 1"));
     return row.lastElementChild.textContent.trim() === "20" || row.textContent;`,
  );
  await screenshot("03-web-count");

  check("no page errors", pageErrors.length === 0, pageErrors.join("; "));
  check("no console errors", consoleErrors.length === 0, consoleErrors.join("; "));
} finally {
  await finish();
}
