// End-to-end check of the phone's product list (docs/10-products.md, task 4),
// in headless Chrome at phone size: add a product, change it, hide it, bring
// it back, and see that it all survives a reload. Screenshots go to
// .output/products-check.
//
// Run with: npm run build:node && npm run check:products
import { startStack } from "./lib/stack.mjs";

const { go, step, check, screenshot, size, run, noSideScroll, pageErrors, consoleErrors, finish } =
  await startStack({ name: "products-check", port: 4404, debugPort: 9337 });

try {
  await size(390, 844, true);
  await go("/", "Jina la duka");
  await step(
    "a new shop is set up",
    `fill("Jina la duka", "Duka la Mama Fatma"); fill("Pesa taslimu iliyopo kwenye droo sasa", "50000");
     click("Anza"); return await waitText("Nyumbani");`,
  );

  await go("/settings", "Bidhaa");
  await step(
    "Settings has a Bidhaa row",
    `click("Bidhaa"); return await waitText("Bado hakuna bidhaa");`,
  );
  await step(
    "a product is added with a price and stock tracking",
    `click("Bidhaa mpya"); await sleep(200);
     fill("Jina la bidhaa", "Sukari kilo 1"); fill("Bei ya kuuza (si lazima)", "3000");
     click("Ndiyo"); await sleep(200);
     fill("Zilizopo sasa", "12");
     click("Hifadhi", "form button"); await sleep(600);
     return document.body.innerText.includes("Sukari kilo 1") && document.body.innerText.includes("3,000");`,
  );
  await step(
    "an empty name is refused",
    `click("Bidhaa mpya"); await sleep(200); click("Hifadhi", "form button");
     const ok = await waitText("Andika jina la bidhaa."); click("Ghairi"); return ok;`,
  );
  await screenshot("01-list");

  await go("/products", "Sukari kilo 1");
  check("the product is still there after a reload", true);
  await step(
    "the product is changed",
    `click("Sukari kilo 1"); await sleep(300);
     fill("Bei ya kuuza (si lazima)", "3200"); click("Hifadhi", "form button"); await sleep(600);
     return document.body.innerText.includes("3,200");`,
  );
  await step(
    "the product is hidden and moves to the hidden list",
    `click("Sukari kilo 1"); await sleep(300); click("Ficha bidhaa"); await sleep(600);
     return await waitText("Bidhaa zilizofichwa");`,
  );
  await screenshot("02-hidden");
  await step(
    "the product comes back",
    `click("Sukari kilo 1"); await sleep(300); click("Rudisha bidhaa"); await sleep(600);
     return !document.body.innerText.includes("Bidhaa zilizofichwa");`,
  );
  await step(
    "a warning level of 10 is set; 12 left is not low",
    `click("Sukari kilo 1"); await sleep(300);
     fill("Nionye zikibaki (si lazima)", "10"); click("kilo", "button"); await sleep(200); click("Hifadhi", "form button"); await sleep(600);
     return document.body.innerText.includes("Zilizobaki: 12") && !document.body.innerText.includes("Zinaisha");`,
  );
  await go("/add?type=sale", "Bei jumla (TSh)");
  await step(
    "selling 3 leaves 9, which is low",
    `click("Sukari kilo 1", "[role=radio]"); await sleep(200);
     fill("Idadi", "3"); click("Hifadhi", "button[type=submit]");
     return await waitText("Imehifadhiwa");`,
  );
  await go("/products", "Sukari kilo 1");
  await step(
    "the list marks it and counts the low products",
    `return (await waitText("Bidhaa 1 zinaisha") && document.body.innerText.includes("Zilizobaki: 9 kilo")) || document.body.innerText.slice(0, 600);`,
  );
  await screenshot("03-low");
  check("the page fits the phone width", await noSideScroll());
  check("no page errors", pageErrors.length === 0, pageErrors.join("; "));
  check("no console errors", consoleErrors.length === 0, consoleErrors.join("; "));
} finally {
  await finish();
}
