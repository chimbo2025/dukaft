// End-to-end check of the PIN on a shared phone (docs/02-mobile-pilot.md,
// task 15), in headless Chrome at phone size. Sets a PIN in Settings, then
// checks that a reload asks for it, a wrong PIN is refused, the right one
// opens the app, "lock now" locks, wrong tries make it wait even after a
// reload, the web system is not locked, and the recovery code removes the
// PIN. Screenshots go to .output/lock-check.
//
// Uses the same harness as the other checks (scripts/lib/stack.mjs); the
// backend is started but the phone here is not linked.
//
// Run with: npm run build:node && npm run check:lock
import { startStack } from "./lib/stack.mjs";

const { go, step, check, screenshot, size, run, noSideScroll, pageErrors, finish } =
  await startStack({ name: "lock-check" });

const LOCKED = "Weka PIN kufungua";
const keypad = (digits) =>
  `for (const d of ${JSON.stringify(digits)}) { document.querySelector('[aria-label="Tarakimu ' + d + '"]').click(); await sleep(80); }`;

try {
  await size(390, 844, true);
  await go("/", "Jina la duka");
  await step(
    "a new shop is set up",
    `fill("Jina la duka", "Duka la Mama Fatma"); fill("Pesa taslimu iliyopo kwenye droo sasa", "50000");
     click("Anza"); return await waitText("Nyumbani");`,
  );

  await go("/settings", "PIN ya simu");
  await step(
    "a PIN is set in Settings and the recovery code is shown once",
    `click("Weka PIN"); await sleep(200);
     fill("PIN mpya (tarakimu 4)", "4821"); fill("Andika PIN mpya tena", "4821");
     click("Weka PIN", "form button"); 
     return await waitText("Andika namba hii ya dharura");`,
  );
  const code = await run(
    `return document.querySelector("[data-testid=recovery-code]").textContent`,
  );
  check("the recovery code has 8 digits", /^\d{4} \d{4}$/.test(code ?? ""), code);
  await screenshot("01-recovery-code");
  await step(
    "the PIN is not stored in plain text",
    `click("Nimeiandika"); await sleep(200);
     const stored = localStorage.getItem("dukaft-pin") || "";
     return !!stored && !stored.includes("4821") && !stored.includes(${JSON.stringify((code ?? "").replace(" ", ""))});`,
  );

  await go("/", LOCKED);
  await step(
    "opening the app asks for the PIN and shows nothing else",
    `return document.body.innerText.includes(${JSON.stringify(LOCKED)}) && !document.body.innerText.includes("Nyumbani");`,
  );
  check("the lock screen fits the phone width", await noSideScroll());
  await screenshot("02-lock-screen");
  await step("a wrong PIN is refused", `${keypad("1111")} return await waitText("PIN si sahihi");`);
  await step("the right PIN opens the app", `${keypad("4821")} return await waitText("Nyumbani");`);

  // Opening a page reloads it, so the PIN is asked again first.
  await go("/settings", LOCKED);
  await step(
    "lock now locks the app",
    `${keypad("4821")} if (!(await waitText("Funga sasa"))) return "not opened";
     click("Funga sasa"); return await waitText(${JSON.stringify(LOCKED)});`,
  );

  await step(
    "five wrong tries make the lock screen wait",
    `for (let i = 0; i < 5; i++) { ${keypad("0000")} await sleep(400); }
     return await waitText("Subiri sekunde");`,
  );
  await screenshot("03-waiting");
  await go("/", LOCKED);
  await step(
    "a reload does not end the wait",
    `return document.body.innerText.includes("Subiri sekunde") &&
       document.querySelector('[aria-label="Tarakimu 4"]').disabled;`,
  );

  await go("/web/login", "Ingia kwenye duka lako");
  await step(
    "the web system is not locked",
    `return !document.body.innerText.includes(${JSON.stringify(LOCKED)});`,
  );

  await go("/", LOCKED);
  await step(
    "a wrong recovery code is refused while waiting, nothing is checked",
    `click("Nimesahau PIN"); await sleep(200); fill("Namba ya dharura", "00000000");
     return document.querySelector("form button[type=submit]").disabled;`,
  );
  await screenshot("04-recovery");
  // End the wait rather than sit through it: the wait itself is covered by unit tests.
  await run(`localStorage.removeItem("dukaft-pin-tries"); return true;`);
  await go("/", LOCKED);
  await step(
    "the recovery code opens the app and removes the PIN",
    `click("Nimesahau PIN"); await sleep(200); fill("Namba ya dharura", ${JSON.stringify(code)});
     submit(); if (!(await waitText("Nyumbani"))) return "not opened";
     return localStorage.getItem("dukaft-pin") === null;`,
  );
  await go("/", "Nyumbani");
  await step(
    "after removing it, the app opens without a PIN",
    `return !document.body.innerText.includes(${JSON.stringify(LOCKED)});`,
  );

  check("no uncaught page errors", pageErrors.length === 0, pageErrors.join(" | "));
} catch (error) {
  check("the check ran to the end", false, String(error));
}
await finish();
