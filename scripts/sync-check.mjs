// End-to-end check of sync between a phone and the web system
// (docs/04-sync.md), in headless Chrome against a real backend. A sale made
// on the web reaches a new phone that links from its first screen; a sale
// made on the phone reaches the web; a void made on the web reaches the
// phone; the owner sees the phone on the overview; an employee's phone
// cannot void. Screenshots go to .output/sync-check.
//
// Needs the backend and a Node build: see scripts/lib/stack.mjs.
//
// Run with: npm run build:node && npm run check:sync
import { startStack } from "./lib/stack.mjs";

const { go, step, check, screenshot, size, apiCall, pageErrors, finish } = await startStack({
  name: "sync-check",
});

const OWNER = { email: "mama.fatma@example.com", password: "duka-salama-2026" };
const EMPLOYEE = { email: "ali@example.com", password: "kazi-njema-2026" };
const saved = `return await waitText("Imehifadhiwa");`;
const desktop = () => size(1280, 900, false);
const phone = () => size(390, 844, true);
const syncNow = `click("Tuma sasa"); return await waitText("Kila kitu kimetumwa.", 15000);`;

try {
  // The owner's account, shop and employee, made the way the web makes them.
  const owner = await apiCall("POST", "auth/signup", {
    name: "Mama Fatma",
    ...OWNER,
    shop: { name: "Duka la Mama Fatma", location: "Mwanakwerekwe", openingCash: 50000 },
  });
  const shopId = owner.shops[0].id;
  await apiCall(
    "POST",
    `shops/${shopId}/staff`,
    { role: "employee", name: "Ali", ...EMPLOYEE },
    owner.token,
  );

  await desktop();
  await go("/web/login", "Ingia kwenye duka lako");
  await step(
    "the owner logs in on the web",
    `fill("Barua pepe", ${JSON.stringify(OWNER.email)}); fill("Nenosiri", ${JSON.stringify(OWNER.password)});
     submit(); return await waitText("Muhtasari");`,
  );
  await go("/web/records?add=sale", "Ongeza kumbukumbu");
  await step(
    "a sale is recorded on the web",
    `fill("Bidhaa", "Sukari ya wavuti"); fill("Bei jumla (TSh)", "3000"); submit(); ${saved}`,
  );

  await phone();
  await go("/", "Tayari una duka mtandaoni? Ingia");
  await step(
    "a new phone links from its first screen",
    `click("Tayari una duka mtandaoni? Ingia"); await sleep(200);
     fill("Barua pepe", ${JSON.stringify(OWNER.email)}); fill("Nenosiri", ${JSON.stringify(OWNER.password)});
     submit(); return await waitText("Duka la Mama Fatma", 15000);`,
  );
  check("the web's sale is on the phone", await go("/records", "Sukari ya wavuti"));
  await screenshot("01-phone-records");

  await go("/add?type=sale", "Bei jumla (TSh)");
  await step(
    "a sale is recorded on the phone",
    `fill("Bidhaa", "Mkate wa simu"); fill("Bei jumla (TSh)", "1500");
     click("Hifadhi", "button[type=submit]"); ${saved}`,
  );
  await go("/settings", "Imeunganishwa");
  await step("the phone sends it", syncNow);
  await screenshot("02-phone-settings");

  await desktop();
  check("the phone's sale is on the web", await go("/web/records", "Mkate wa simu"));
  await step(
    "the owner voids the phone's sale on the web",
    `find("tr", "Mkate wa simu").click();
     if (!(await waitText("Imeandikwa na"))) return "no detail";
     click("Futa kumbukumbu"); await sleep(200);
     fill("Sababu ya kufuta", "Imerudishwa"); await sleep(100); submit();
     return await waitText("Imefutwa na");`,
  );
  check("the owner sees the phone on the overview", await go("/web", "Simu zilizounganishwa"));
  await step(
    "the phone's sale count is shown",
    `return await waitText("Kumbukumbu 1 zimepokelewa");`,
  );
  await screenshot("03-web-overview");

  await phone();
  await go("/settings", "Imeunganishwa");
  await step("the phone receives the void", syncNow);
  await go("/records", "Sukari ya wavuti");
  await step(
    "the sale shows as voided on the phone",
    `if (document.body.innerText.includes("Mkate wa simu")) return "still listed as active";
     document.querySelector('button[aria-label="Chuja kwa tarehe"]').click(); await sleep(300);
     click("Onyesha zilizofutwa"); await sleep(300);
     click("Mkate wa simu", "a"); return await waitText("Imefutwa");`,
  );

  await go("/settings", "Imeunganishwa");
  await step(
    "the owner unlinks the phone and the records stay",
    `click("Acha kuunganisha"); await sleep(300);
     click("Acha kuunganisha", "[role=alertdialog] button");
     return await waitText("Ingia na unganisha");`,
  );
  await step(
    "the employee links the same phone",
    `fill("Barua pepe", ${JSON.stringify(EMPLOYEE.email)}); fill("Nenosiri", ${JSON.stringify(EMPLOYEE.password)});
     document.querySelector("input[type=password]").form.requestSubmit();
     return await waitText("Mfanyakazi", 15000);`,
  );
  await go("/records", "Sukari ya wavuti");
  await step(
    "the employee's phone does not offer void or correct",
    `click("Sukari ya wavuti", "a"); if (!(await waitText("Sukari ya wavuti"))) return "no detail";
     await sleep(300);
     return !find("button", "Futa kumbukumbu") && !find("a", "Rekebisha");`,
  );
  await screenshot("04-employee-record");

  check("no errors in the page", pageErrors.length === 0, pageErrors.slice(0, 3).join(" | "));
} catch (error) {
  check("the check ran to the end", false, String(error));
} finally {
  await finish();
}
