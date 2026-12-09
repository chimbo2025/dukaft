// End-to-end check of writing an entry in words (docs/07-ai-model.md), in
// headless Chrome against a real backend. On the web, a sentence about a
// known customer opens a filled credit-sale form; on a linked phone, a cash
// sale sentence opens a filled form; both are saved only after checking, and
// the server keeps both sentences as masked examples. Offline, the phone's
// box explains and the normal form still saves. Screenshots go to
// .output/assistant-check.
//
// Needs the backend and a Node build: see scripts/lib/stack.mjs.
//
// Run with: npm run build:node && npm run check:assistant
import { startStack } from "./lib/stack.mjs";

const { go, step, check, screenshot, size, send, apiCall, django, pageErrors, finish } =
  await startStack({ name: "assistant-check" });

const OWNER = { email: "mama.fatma@example.com", password: "duka-salama-2026" };
const desktop = () => size(1280, 900, false);
const phone = () => size(390, 844, true);
const examples = () =>
  django(`
from assistant.models import Example
print("|".join(e.text for e in Example.objects.order_by("created_at")))
`);

try {
  const owner = await apiCall("POST", "auth/signup", {
    name: "Mama Fatma",
    ...OWNER,
    shop: { name: "Duka la Mama Fatma", location: "Mwanakwerekwe", openingCash: 50000 },
  });
  const shopId = owner.shops[0].id;
  await apiCall("POST", `shops/${shopId}/customers`, { name: "Juma Hassan" }, owner.token);

  await desktop();
  await go("/web/login", "Ingia kwenye duka lako");
  await step(
    "the owner logs in on the web",
    `fill("Barua pepe", ${JSON.stringify(OWNER.email)}); fill("Nenosiri", ${JSON.stringify(OWNER.password)});
     submit(); return await waitText("Muhtasari");`,
  );
  await go("/web/records", "Andika kwa maneno");
  await step(
    "a sentence about a customer becomes a filled credit-sale form",
    `click("Andika kwa maneno"); await sleep(300);
     fill("Kumbukumbu kwa maneno", "Juma amekopa unga 4500"); await sleep(100); submit();
     if (!(await waitText("Kutoka kwa maneno"))) return "no draft";
     await sleep(300);
     const total = input("Bei jumla (TSh)").value.replace(/\\D/g, "");
     const item = input("Bidhaa").value;
     const customer = input("Chagua mteja");
     const chosen = customer.options[customer.selectedIndex]?.text || "";
     return total === "4500" && item === "Unga" && chosen.includes("Juma Hassan") ||
       JSON.stringify({ total, item, chosen });`,
  );
  await screenshot("01-web-draft");
  await step(
    "it is saved only when the owner saves it",
    `submit(); return await waitText("Imehifadhiwa");`,
  );
  check("the credit sale is listed", await go("/web/customers", "TSh 4,500"));
  await new Promise((r) => setTimeout(r, 500));
  check(
    "the server kept the sentence with the name masked",
    examples() === "<mteja> amekopa unga 4500",
    examples(),
  );

  await phone();
  await go("/", "Tayari una duka mtandaoni? Ingia");
  await step(
    "a phone links to the shop",
    `click("Tayari una duka mtandaoni? Ingia"); await sleep(200);
     fill("Barua pepe", ${JSON.stringify(OWNER.email)}); fill("Nenosiri", ${JSON.stringify(OWNER.password)});
     document.querySelector("input[type=password]").form.requestSubmit();
     return await waitText("Duka la Mama Fatma", 15000);`,
  );
  await go("/add", "Andika kwa maneno");
  await step(
    "on the phone, a sentence becomes a filled sale form",
    `fill("Andika kwa maneno", "nimeuza sukari 3000 kwa mpesa"); await sleep(100);
     document.getElementById("words").form.requestSubmit();
     if (!(await waitText("Kutoka kwa maneno", 10000))) return "no draft";
     await sleep(300);
     const total = input("Bei jumla (TSh)").value.replace(/\\D/g, "");
     return (input("Bidhaa").value === "Sukari" && total === "3000") ||
       JSON.stringify({ item: input("Bidhaa").value, total });`,
  );
  await screenshot("02-phone-draft");
  await step(
    "and is saved after checking",
    `click("Hifadhi", "button[type=submit]"); return await waitText("Imehifadhiwa");`,
  );
  await new Promise((r) => setTimeout(r, 1000));
  check(
    "the phone's sentence is kept as an example too",
    examples().endsWith("|nimeuza sukari 3000 kwa mpesa"),
    examples(),
  );

  await go("/add", "Andika kwa maneno");
  await send("Network.enable");
  await send("Network.emulateNetworkConditions", {
    offline: true,
    latency: 0,
    downloadThroughput: -1,
    uploadThroughput: -1,
  });
  await step(
    "offline, the box explains and nothing breaks",
    `fill("Andika kwa maneno", "nimeuza chai 500"); await sleep(100);
     document.getElementById("words").form.requestSubmit();
     return await waitText("Kusoma maneno kunahitaji intaneti");`,
  );
  await screenshot("03-phone-offline");
  await step(
    "offline, the normal sale form still saves",
    `click("Mauzo", "a"); await sleep(500);
     fill("Bidhaa", "Chai"); fill("Bei jumla (TSh)", "500");
     click("Hifadhi", "button[type=submit]"); return await waitText("Imehifadhiwa");`,
  );
  await send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 0,
    downloadThroughput: -1,
    uploadThroughput: -1,
  });

  check("no errors in the page", pageErrors.length === 0, pageErrors.slice(0, 3).join(" | "));
} catch (error) {
  check("the check ran to the end", false, String(error));
} finally {
  await finish();
}
