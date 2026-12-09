/**
 * Sample shop for trying the app and for shop visits. Marked `demo` so the
 * app shows a banner and offers to clear it. Never mixed with a real shop.
 */
import { addDays } from "@/domain/dates";
import { expectedCash } from "@/domain/ledger";
import {
  createId,
  type Customer,
  type LedgerRecord,
  type NewRecord,
  type Shop,
} from "@/domain/records";
import type { LedgerData } from "./store";

export function demoData(today: string, now: Date = new Date()): LedgerData {
  const openingDate = addDays(today, -20);
  const shop: Shop = {
    id: createId(),
    name: "Duka la Mama Fatma",
    location: "Mwanakwerekwe, Unguja",
    openingCash: 40000,
    openingDate,
    createdAt: now.toISOString(),
    demo: true,
  };
  const customer = (name: string, phone?: string): Customer => ({
    id: createId(),
    shopId: shop.id,
    name,
    ...(phone ? { phone } : {}),
    createdAt: now.toISOString(),
  });
  const people = {
    zainab: customer("Bi Zainab", "0777123456"),
    haji: customer("Mzee Haji"),
    ali: customer("Ali Juma", "0712345678"),
    mwanaisha: customer("Mwanaisha Said", "0773456789"),
    khamis: customer("Khamis Omar", "0715987654"),
    asha: customer("Asha Bakari"),
    makame: customer("Juma Makame", "0776234567"),
    rehema: customer("Rehema Mussa", "0719345678"),
    salim: customer("Salim Abdalla"),
  };

  const records: LedgerRecord[] = [];
  // Records of one day get times through the day, 07:00 to 20:00 in Zanzibar (UTC+3).
  const perDay = new Map<string, number>();
  const add = (daysAgo: number, draft: NewRecord) => {
    const businessDate = addDays(today, -daysAgo);
    const n = perDay.get(businessDate) ?? 0;
    perDay.set(businessDate, n + 1);
    const minutes = 4 * 60 + ((n * 37) % (13 * 60));
    const time = `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
    records.push({
      ...draft,
      businessDate,
      id: createId(),
      shopId: shop.id,
      createdAt: `${businessDate}T${time}:00.000Z`,
    } as LedgerRecord);
  };
  const sale = (daysAgo: number, description: string, total: number, mobile = false) =>
    add(daysAgo, {
      type: "sale",
      businessDate: "",
      description,
      total,
      paidCash: mobile ? 0 : total,
      paidMobile: mobile ? total : 0,
    });
  const credit = (daysAgo: number, who: Customer, description: string, total: number, paid = 0) =>
    add(daysAgo, {
      type: "sale",
      businessDate: "",
      description,
      total,
      paidCash: paid,
      paidMobile: 0,
      customerId: who.id,
    });
  const repay = (daysAgo: number, who: Customer, amount: number, method: "cash" | "mobile") =>
    add(daysAgo, { type: "repayment", businessDate: "", customerId: who.id, amount, method });
  const expense = (
    daysAgo: number,
    description: string,
    amount: number,
    category: "stock" | "running",
    method: "cash" | "mobile" = "cash",
  ) => add(daysAgo, { type: "expense", businessDate: "", description, amount, method, category });

  add(20, { type: "openingDebt", businessDate: "", customerId: people.haji.id, amount: 8000 });
  add(20, { type: "openingDebt", businessDate: "", customerId: people.zainab.id, amount: 3700 });
  add(20, { type: "openingDebt", businessDate: "", customerId: people.salim.id, amount: 4500 });

  const items: [string, number][] = [
    ["Mchele 2kg", 6400],
    ["Sukari 1kg", 3200],
    ["Mkate", 500],
    ["Maji ya Kilimanjaro", 1000],
    ["Mafuta ya kupikia 1L", 5500],
    ["Unga wa ngano 1kg", 2600],
    ["Soda", 1000],
    ["Sabuni ya kufulia", 1500],
    ["Chai ya majani", 1200],
    ["Maziwa ya unga", 4800],
    ["Mayai 6", 2400],
    ["Vocha ya simu", 2000],
  ];
  const customers = Object.values(people);
  for (let day = 19; day >= 0; day--) {
    // Busier on some days, so the chart has shape.
    const rounds = 1 + ((day * 7) % 3);
    for (let round = 0; round < rounds; round++) {
      items.forEach(([description, total], i) => {
        const k = day + i + round;
        if (k % 3 === 0) sale(day, description, total);
        else if (k % 5 === 0) sale(day, description, total, true);
      });
    }
    if (day % 2 === 0) {
      const who = customers[day % customers.length]!;
      const [description, total] = items[(day * 5) % items.length]!;
      credit(day, who, description, total * 2, day % 4 === 0 ? total : 0);
    }
    if (day % 3 === 1) {
      const who = customers[(day + 3) % customers.length]!;
      repay(day, who, 2000 + (day % 4) * 1000, day % 2 ? "mobile" : "cash");
    }
    if (day % 4 === 0) expense(day, "Usafiri", 6000, "running");
    if (day % 7 === 3) expense(day, "Mifuko ya plastiki", 4000, "stock");

    // Past days are closed each evening; a few counts are a little off.
    if (day > 0 && day !== 6) {
      const date = addDays(today, -day);
      const expected = expectedCash(records, shop, date);
      const off = day % 5 === 0 ? -500 : day % 7 === 0 ? 1000 : 0;
      add(day, {
        type: "dayClosing",
        businessDate: "",
        expectedCash: expected,
        countedCash: expected + off,
        ...(off ? { note: off < 0 ? "Chenji iliyopotea" : "Nimekuta pesa ya ziada" } : {}),
      });
    }
  }

  expense(15, "Bidhaa kutoka Darajani", 85000, "stock", "mobile");
  expense(8, "Kodi ya duka", 60000, "running", "mobile");
  expense(4, "Mchele gunia 25kg", 72000, "stock");
  add(12, { type: "transfer", businessDate: "", amount: 30000, from: "cash", to: "mobile" });
  add(5, { type: "transfer", businessDate: "", amount: 15000, from: "mobile", to: "cash" });
  credit(5, people.ali, "Mafuta na sukari", 8700);
  credit(3, people.mwanaisha, "Mchele, mafuta na sabuni", 14300, 4300);
  credit(2, people.khamis, "Vocha na soda", 5000);
  repay(3, people.haji, 3000, "cash");
  repay(1, people.zainab, 2000, "mobile");
  repay(0, people.makame, 3000, "cash");
  repay(0, people.haji, 1500, "mobile");
  add(2, {
    type: "withdrawal",
    businessDate: "",
    description: "Chakula cha nyumbani",
    amount: 10000,
    form: "money",
    method: "cash",
  });
  add(1, {
    type: "withdrawal",
    businessDate: "",
    description: "Unga na sukari",
    amount: 5800,
    form: "goods",
  });
  expense(0, "Umeme (LUKU)", 10000, "running");
  credit(0, people.zainab, "Mchele na sukari", 12500, 2500);
  credit(0, people.rehema, "Maziwa na mayai", 7200);

  // Today's records end now, not later in the day.
  const todays = records.filter((r) => r.businessDate === today);
  todays.forEach((r, i) => {
    const at = new Date(now.getTime() - (todays.length - i) * 17 * 60_000);
    r.createdAt = at.toISOString();
  });

  return { shop, customers, products: [], suppliers: [], records };
}
