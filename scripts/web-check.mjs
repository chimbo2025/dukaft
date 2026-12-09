// End-to-end check of the web system (/web) against a real backend, in
// headless Chrome. An owner signs up, records sales, a credit sale with a new
// customer and an expense, voids and corrects records, closes the day, adds
// an employee and imports a phone backup. Then the employee logs in and is
// shown only what an employee may see. Screenshots go to .output/web-check.
//
// Needs the backend and a Node build: see scripts/lib/stack.mjs.
//
// Run with: npm run build:node && npm run check:web
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { startStack } from "./lib/stack.mjs";

const {
  backend,
  work,
  send,
  run,
  go,
  step,
  check,
  screenshot,
  size,
  noSideScroll,
  pageErrors,
  consoleErrors,
  finish,
} = await startStack({ name: "web-check" });

// A phone backup made from the backend's copy of the phone's sample shop.
const fixture = JSON.parse(readFileSync(join(backend, "tests/fixtures/parity.json"), "utf8"));
const backupPath = join(work, "dukaledger-backup.json");
writeFileSync(
  backupPath,
  JSON.stringify({
    format: "dukaft-backup",
    version: 1,
    exportedAt: new Date().toISOString(),
    shop: fixture.shop,
    customers: fixture.customers,
    records: fixture.records,
  }),
);

await size(1280, 900, false);

const saved = `return await waitText("Imehifadhiwa");`;
const OWNER = { email: "mama.fatma@example.com", password: "duka-salama-2026" };
const EMPLOYEE = { email: "ali@example.com", password: "kazi-njema-2026" };

try {
  check("a logged-out visit goes to the login", await go("/web", "Ingia kwenye duka lako"));
  await step(
    "a wrong password shows a clear message",
    `fill("Barua pepe", "nobody@example.com"); fill("Nenosiri", "wrong-password-1"); submit();
     return await waitText("Barua pepe au nenosiri si sahihi.");`,
  );
  await screenshot("01-login");

  await go("/web/signup", "Fungua akaunti ya duka");
  await step(
    "an owner signs up with a shop",
    `fill("Jina lako", "Mama Fatma"); fill("Barua pepe", ${JSON.stringify(OWNER.email)});
     fill("Nenosiri", ${JSON.stringify(OWNER.password)}); fill("Jina la duka", "Duka la Mama Fatma");
     fill("Mahali", "Mwanakwerekwe"); fill("Pesa taslimu iliyopo kwenye droo sasa", "50000");
     submit(); return await waitText("Siku 7");`,
  );
  await step(
    "the owner sees the overview menu",
    `return !!find("a", "Muhtasari") && !!find("a", "Wafanyakazi");`,
  );

  await go("/web/records?add=sale", "Ongeza kumbukumbu");
  await step(
    "a cash sale is saved",
    `fill("Bidhaa", "Sukari 1kg"); fill("Bei jumla (TSh)", "3000"); submit(); ${saved}`,
  );
  await go("/web/records?add=sale", "Ongeza kumbukumbu");
  await step(
    "a credit sale needs a customer, who can be added on the spot",
    `fill("Bidhaa", "Mafuta"); fill("Bei jumla (TSh)", "2000"); click("Mkopo");
     await sleep(200); submit();
     if (!(await waitText("Mauzo ya mkopo yanahitaji jina la mteja."))) return "no customer error";
     click("+ Mteja mpya");
     await sleep(200);
     type(document.querySelector('input[aria-label="Jina la mteja"]'), "Juma");
     click("Hifadhi");
     for (let i = 0; i < 50 && !input("Chagua mteja").value; i++) await sleep(100);
     await sleep(200); submit(); ${saved}`,
  );
  await go("/web/records?add=expense", "Ongeza kumbukumbu");
  await step(
    "an expense is saved",
    `fill("Maelezo", "Umeme"); fill("Kiasi (TSh)", "1000"); submit(); ${saved}`,
  );
  await go("/web/records", "Kumbukumbu 3");
  await screenshot("02-records");

  await step(
    "a record is voided with a reason, and shows as voided",
    `find("tr", "Umeme").click();
     if (!(await waitText("Imeandikwa na"))) return "no detail";
     click("Futa kumbukumbu"); await sleep(200);
     fill("Sababu ya kufuta", "Nimekosea"); await sleep(100); submit();
     // The voided state is the outcome; the short "saved" pop-up is not always caught headless.
     return await waitText("Imefutwa na");`,
  );
  await go("/web/records", "Sukari 1kg");
  await step(
    "a sale is corrected: the old one is voided and the new one saved",
    `find("tr", "Sukari 1kg").click();
     if (!(await waitText("Rekebisha"))) return "no correct button";
     click("Rekebisha"); await sleep(300);
     fill("Bei jumla (TSh)", "3500"); fill("Sababu ya kurekebisha", "Bei"); await sleep(100); submit();
     return await waitText("Imehifadhiwa");`,
  );
  check("the corrected price is listed", await go("/web/records", "TSh 3,500"));

  check("the overview adds up today's sales", await go("/web", "TSh 5,500"));
  await screenshot("03-overview");

  check("the customer owes the credit", await go("/web/customers", "TSh 2,000"));
  await step(
    "the customer's statement opens",
    `click("Juma", "a"); return await waitText("Taarifa ya deni");`,
  );
  await screenshot("04-statement");

  check("the closing page shows expected cash", await go("/web/closing", "TSh 53,500"));
  await step(
    "the day is closed with the counted cash",
    `fill("Pesa uliyohesabu", "53000"); submit(); return await waitText("Siku imefungwa");`,
  );
  await step("the shortfall is shown", `return await waitText("Imepungua TSh 500");`);

  await go("/web/import", "Leta kumbukumbu kutoka simu");
  const fileInput = await send("Runtime.evaluate", {
    expression: "document.querySelector('input[type=file]')",
  });
  await send("DOM.setFileInputFiles", {
    files: [backupPath],
    objectId: fileInput.result.result.objectId,
  });
  await step(
    "a phone backup is imported",
    `await sleep(200); submit(); return await waitText("Zimeletwa: kumbukumbu ${fixture.records.length}, wateja ${fixture.customers.length}.", 20000);`,
  );
  await step(
    "importing it again brings nothing twice",
    `submit(); return await waitText("Zimeletwa: kumbukumbu 0, wateja 0.", 20000);`,
  );

  await go("/web/staff", "Wafanyakazi");
  await step(
    "the owner adds an employee",
    `click("Ongeza mtu"); await sleep(300);
     fill("Jina", "Ali"); fill("Barua pepe", ${JSON.stringify(EMPLOYEE.email)});
     fill("Nenosiri la kwanza", ${JSON.stringify(EMPLOYEE.password)}); submit();
     return await waitText(${JSON.stringify(EMPLOYEE.email)});`,
  );
  await screenshot("05-staff");

  await step(
    "the owner logs out",
    `click("Toka"); return await waitText("Ingia kwenye duka lako");`,
  );
  await step(
    "the employee logs in and lands on today's records",
    `fill("Barua pepe", ${JSON.stringify(EMPLOYEE.email)}); fill("Nenosiri", ${JSON.stringify(EMPLOYEE.password)});
     submit(); return await waitText("Unaona kumbukumbu za leo tu.");`,
  );
  await step(
    "the employee's menu has no overview, staff or import",
    `return !find("a", "Muhtasari") && !find("a", "Wafanyakazi") && !find("a", "Leta kutoka simu");`,
  );
  check(
    "the staff page sends the employee back to records",
    await go("/web/staff", "Unaona kumbukumbu za leo tu."),
  );
  await go("/web/records?add=sale", "Ongeza kumbukumbu");
  await step(
    "the employee records a sale",
    `fill("Bidhaa", "Chumvi"); fill("Bei jumla (TSh)", "500"); submit(); ${saved}`,
  );
  await go("/web/records", "Chumvi");
  await step(
    "the employee cannot void or correct",
    `find("tr", "Chumvi").click();
     if (!(await waitText("Imeandikwa na"))) return "no detail";
     return !find("button", "Rekebisha") && !find("button", "Futa kumbukumbu");`,
  );

  // Phone-sized browser: the same pages fit without sideways scrolling.
  await size(390, 844, true);
  for (const [path, waitText] of [
    ["/web/records", "Chumvi"],
    ["/web/customers", "Juma"],
    ["/web/closing", "Siku imefungwa"],
    ["/web/settings", "Mipangilio"],
  ]) {
    await go(path, waitText);
    check(`${path} fits a 390 px screen`, await noSideScroll());
    await screenshot(`06-phone${path.replace(/\//g, "-")}`);
  }
  await step(
    "the menu opens on a narrow screen",
    `click("", "button[aria-label='Fungua menyu']"); return await waitText("Kumbukumbu");`,
  ).catch(() => {});

  check("no errors in the page", pageErrors.length === 0, pageErrors.slice(0, 3).join(" | "));
  // Includes errors React catches and logs, such as a page shown without an open shop.
  check(
    "no errors logged in the console",
    consoleErrors.length === 0,
    consoleErrors.slice(0, 3).join(" | "),
  );
} finally {
  await finish();
}
