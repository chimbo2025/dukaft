// End-to-end check of a forgotten password (docs/05-web-dashboard.md, task 9),
// in headless Chrome against a real backend. The user asks for a link on the
// login page, gets an email (read from the files the check's backend writes),
// opens the link, sets a new password and logs in with it. The link works
// once only; an unknown email gets the same answer and no email; a mismatched
// or weak password is refused. Screenshots go to .output/reset-check.
//
// Run with: npm run build:node && npm run check:reset
import { startStack } from "./lib/stack.mjs";

const {
  go,
  step,
  check,
  screenshot,
  size,
  run,
  apiCall,
  emails,
  pageErrors,
  consoleErrors,
  finish,
} = await startStack({ name: "reset-check", port: 4405, debugPort: 9338 });

const EMAIL = "mama.fatma@example.com";
const OLD = "duka-salama-2026";
const NEW = "nenosiri-jipya-2027";
const linkIn = (text) => text.match(/https?:\/\/\S+\/web\/reset\?uid=\S+&token=\S+/)?.[0];

try {
  await apiCall("POST", "auth/signup", {
    name: "Mama Fatma",
    email: EMAIL,
    password: OLD,
    shop: { name: "Duka la Mama Fatma", location: "Mwanakwerekwe", openingCash: 50000 },
  });

  await size(390, 844, true);
  await go("/web/login", "Ingia kwenye duka lako");
  await step(
    "the login page offers a forgotten password",
    `click("Umesahau nenosiri?"); return await waitText("Umesahau nenosiri", 5000) && location.pathname === "/web/forgot";`,
  );
  await screenshot("01-forgot");

  await step(
    "an unknown email gets the same answer and no email",
    `fill("Barua pepe", "hakuna@example.com"); submit();
     return await waitText("Kama barua pepe hii ina akaunti");`,
  );
  check("no email was sent for it", emails().length === 0);

  await go("/web/forgot", "Umesahau nenosiri");
  await step(
    "the real email gets the same answer",
    `fill("Barua pepe", ${JSON.stringify(EMAIL)}); submit();
     return await waitText("Kama barua pepe hii ina akaunti");`,
  );
  const sent = emails();
  check(
    "one email was sent, in Swahili, with a link",
    sent.length === 1 && !!linkIn(sent[0]) && sent[0].includes("Habari Mama Fatma"),
  );
  const link = linkIn(sent[0] ?? "") ?? "";
  const path = link.replace(/^https?:\/\/[^/]+/, "");

  await go(path, "Weka nenosiri jipya");
  await screenshot("02-reset");
  await step(
    "two different passwords are refused",
    `fill("Nenosiri jipya", ${JSON.stringify(NEW)}); fill("Andika nenosiri jipya tena", "tofauti-kabisa-1");
     submit(); return await waitText("Manenosiri mawili hayafanani.");`,
  );
  await step(
    "a weak password is refused",
    `fill("Nenosiri jipya", "12345678"); fill("Andika nenosiri jipya tena", "12345678");
     submit(); return await waitText("Nenosiri lisiwe namba tu.")`,
  );
  await step(
    "a good password is accepted and goes to the login",
    `fill("Nenosiri jipya", ${JSON.stringify(NEW)}); fill("Andika nenosiri jipya tena", ${JSON.stringify(NEW)});
     submit(); return await waitText("Ingia kwenye duka lako") && location.pathname === "/web/login";`,
  );
  await step(
    "the old password no longer works",
    `fill("Barua pepe", ${JSON.stringify(EMAIL)}); fill("Nenosiri", ${JSON.stringify(OLD)});
     submit(); return await waitText("Barua pepe au nenosiri si sahihi.");`,
  );
  await step(
    "the new password logs in",
    `fill("Nenosiri", ${JSON.stringify(NEW)}); submit(); return await waitText("Muhtasari");`,
  );

  await run(`localStorage.clear(); return true;`);
  await go(path, "Weka nenosiri jipya");
  await step(
    "the same link does not work a second time",
    `fill("Nenosiri jipya", "tena-jipya-2028"); fill("Andika nenosiri jipya tena", "tena-jipya-2028");
     submit(); return await waitText("Kiungo hiki hakifanyi kazi tena") && !!document.body.innerText.includes("Omba kiungo kipya");`,
  );
  await screenshot("03-link-used");
  await go("/web/reset", "Kiungo hiki hakifanyi kazi tena");
  check("a reset page without a link says so", true);

  check("no uncaught page errors", pageErrors.length === 0, pageErrors.join(" | "));
  check(
    "no errors logged in the console",
    consoleErrors.length === 0,
    consoleErrors.slice(0, 3).join(" | "),
  );
} catch (error) {
  check("the check ran to the end", false, String(error));
}
await finish();
