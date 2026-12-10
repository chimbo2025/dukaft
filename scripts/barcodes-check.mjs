// End-to-end check of barcodes on the phone (docs/13-barcodes.md, task 3), in
// headless Chrome at phone size: give a product a code, see a second product
// refused the same code, find the product by typing the code at the sale, and
// add a product from an unknown code. The camera itself needs a real phone and
// is not tried here. Screenshots go to .output/barcodes-check.
//
// Run with: npm run build:node && npm run check:barcodes
import { startStack } from "./lib/stack.mjs";

const { go, step, check, screenshot, size, run, pageErrors, consoleErrors, finish } =
  await startStack({ name: "barcodes-check", port: 4411, debugPort: 9344 });

try {
  await size(390, 844, true);
  await go("/", "Jina la duka");
  await step(
    "a new shop is set up",
    `fill("Jina la duka", "Duka la Mama Fatma"); fill("Pesa taslimu iliyopo kwenye droo sasa", "50000");
     click("Anza"); return await waitText("Nyumbani");`,
  );
  await go("/products", "Bidhaa mpya");
  await step(
    "a product is added with a barcode",
    `click("Bidhaa mpya"); await sleep(200);
     fill("Jina la bidhaa", "Sukari kilo 1"); fill("Bei ya kuuza (si lazima)", "3000");
     fill("Msimbo wa bidhaa (si lazima)", "6001234567890");
     click("Hifadhi", "form button"); await sleep(600);
     return document.body.innerText.includes("Sukari kilo 1");`,
  );
  await step(
    "a second product with the same code is refused",
    `click("Bidhaa mpya"); await sleep(200);
     fill("Jina la bidhaa", "Unga"); fill("Msimbo wa bidhaa (si lazima)", "6001234567890");
     click("Hifadhi", "form button");
     const ok = await waitText("Msimbo huu tayari uko kwenye bidhaa nyingine."); click("Ghairi"); return ok;`,
  );
  await step(
    "a code that is too short is refused",
    `click("Bidhaa mpya"); await sleep(200);
     fill("Jina la bidhaa", "Unga"); fill("Msimbo wa bidhaa (si lazima)", "12");
     click("Hifadhi", "form button");
     const ok = await waitText("Msimbo si sahihi."); click("Ghairi"); return ok;`,
  );
  await step(
    "a second product with another code is saved",
    `click("Bidhaa mpya"); await sleep(200);
     fill("Jina la bidhaa", "Unga"); fill("Bei ya kuuza (si lazima)", "2500");
     fill("Msimbo wa bidhaa (si lazima)", "777888");
     click("Hifadhi", "form button"); await sleep(600);
     return document.body.innerText.includes("Unga");`,
  );

  await go("/add?type=sale", "Bei jumla (TSh)");
  await step(
    "typing the code and pressing Tafuta picks the product and its price",
    `await waitText("Tafuta kwa msimbo");
     fill("Tafuta kwa msimbo", "6001234567890"); click("Tafuta"); await sleep(400);
     return [input("Bidhaa").value, input("Bei jumla (TSh)").value].join("|") === "Sukari kilo 1|3,000" || [input("Bidhaa").value, input("Bei jumla (TSh)").value].join("|");`,
  );
  await screenshot("01-found");
  await go("/add?type=sale", "Bei jumla (TSh)");
  await step(
    "a handheld scanner (digits then Enter) picks the other product",
    `await waitText("Tafuta kwa msimbo");
     const box = input("Tafuta kwa msimbo");
     fill("Tafuta kwa msimbo", "777888");
     box.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })); await sleep(400);
     return input("Bidhaa").value === "Unga" || input("Bidhaa").value;`,
  );
  await go("/add?type=sale", "Bei jumla (TSh)");
  await step(
    "an unknown code says so and offers to add a product",
    `await waitText("Tafuta kwa msimbo");
     fill("Tafuta kwa msimbo", "555444"); click("Tafuta");
     return await waitText("Hakuna bidhaa yenye msimbo 555444.") && await waitText("Ongeza bidhaa na msimbo huu");`,
  );
  await screenshot("02-unknown");
  await step(
    "the link opens a new product with the code filled in",
    `click("Ongeza bidhaa na msimbo huu", "a"); await waitText("Msimbo wa bidhaa");
     return input("Msimbo wa bidhaa (si lazima)").value === "555444" || input("Msimbo wa bidhaa (si lazima)").value;`,
  );
  await step(
    "the camera button is hidden when the browser cannot scan",
    `return !document.body.innerText.includes("Piga picha msimbo") || "shown";`,
  );

  check("no page errors", pageErrors.length === 0, pageErrors.join("; "));
  check("no console errors", consoleErrors.length === 0, consoleErrors.join("; "));
} finally {
  await finish();
}
