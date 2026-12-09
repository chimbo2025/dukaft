// End-to-end check of packages (docs/06-admin-packages.md), in headless
// Chrome against a real backend. Platform staff put a shop on a small
// package and record its payment; the owner sees the package and payment in
// the web's Settings, the overview explains that reports are not included,
// and a linked phone says why its records wait. Screenshots go to
// .output/packages-check.
//
// Needs the backend and a Node build: see scripts/lib/stack.mjs.
//
// Run with: npm run build:node && npm run check:packages
import { startStack } from "./lib/stack.mjs";

const { go, step, check, screenshot, size, apiCall, django, pageErrors, finish } = await startStack(
  { name: "packages-check" },
);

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

  // What platform staff do in the admin panel (tested in the backend).
  const ends = django(`
import datetime
from billing import plans
from billing.models import Package, Payment
from config.api import shop_today
from shops.models import Shop
pkg = Package.objects.create(code="ndogo", name="Kifurushi Kidogo", price_per_month=5000,
    sync=False, reports=False, statements=False, max_staff=1)
payment = Payment(shop=Shop.objects.get(pk="${shopId}"), package=pkg, months=1, amount=5000,
    paid_on=datetime.date.fromisoformat(shop_today()), method="mpesa", reference="QK7XYZ12")
print(plans.record_payment(payment).ends_on)
`);
  check("the payment adds a subscription", /^\d{4}-\d{2}-\d{2}$/.test(ends), ends);

  await desktop();
  await go("/web/login", "Ingia kwenye duka lako");
  await step(
    "the owner logs in on the web",
    `fill("Barua pepe", ${JSON.stringify(OWNER.email)}); fill("Nenosiri", ${JSON.stringify(OWNER.password)});
     submit(); return await waitText("Muhtasari");`,
  );
  await step(
    "the overview says reports are not in the package",
    `return await waitText("Kifurushi chako hakijumuishi: Muhtasari na ripoti");`,
  );
  await screenshot("01-overview");

  check("Settings shows the package", await go("/web/settings", "Kifurushi Kidogo"));
  await step(
    "and the payment with its reference",
    `return (await waitText("QK7XYZ12")) && (await waitText("M-Pesa")) && (await waitText("TSh 5,000"));`,
  );
  await screenshot("02-settings");

  await go("/web/staff", "Wafanyakazi");
  await step(
    "the staff page shows the limit",
    `return await waitText("Wafanyakazi 0 kati ya 1 wanaoruhusiwa na kifurushi.");`,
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
  await go("/add?type=sale", "Bei jumla (TSh)");
  await step(
    "a sale is recorded on the phone",
    `fill("Bidhaa", "Mkate"); fill("Bei jumla (TSh)", "1500");
     click("Hifadhi", "button[type=submit]"); return await waitText("Imehifadhiwa");`,
  );
  await go("/settings", "Imeunganishwa");
  await step(
    "the phone shows the package and why its records wait",
    `click("Tuma sasa");
     return (await waitText("Kifurushi cha duka lako hakijumuishi hiki.", 15000)) &&
       (await waitText("Kifurushi Kidogo")) &&
       (await waitText("Simu hii inapokea tu")) &&
       (await waitText("Kumbukumbu 1 inasubiri kutumwa"));`,
  );
  await screenshot("03-phone-settings");

  check("no errors in the page", pageErrors.length === 0, pageErrors.slice(0, 3).join(" | "));
} catch (error) {
  check("the check ran to the end", false, String(error));
} finally {
  await finish();
}
