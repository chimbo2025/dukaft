/**
 * Sample shop for trying the app and for shop visits. Marked `demo` so the
 * app shows a banner and offers to clear it. Never mixed with a real shop.
 */
import { addDays } from "@/domain/dates";
import {
  createId,
  type Customer,
  type LedgerRecord,
  type NewRecord,
  type Shop,
} from "@/domain/records";
import type { LedgerData } from "./store";

export function demoData(today: string, now: Date = new Date()): LedgerData {
  const openingDate = addDays(today, -13);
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
  const zainab = customer("Bi Zainab", "0777123456");
  const haji = customer("Mzee Haji");
  const ali = customer("Ali Juma", "0712345678");

  const records: LedgerRecord[] = [];
  const add = (daysAgo: number, draft: NewRecord) => {
    const businessDate = addDays(today, -daysAgo);
    records.push({
      ...draft,
      businessDate,
      id: createId(),
      shopId: shop.id,
      createdAt: `${businessDate}T0${(records.length % 9) + 1}:00:00.000Z`,
    } as LedgerRecord);
  };
  const cashSale = (daysAgo: number, description: string, total: number) =>
    add(daysAgo, {
      type: "sale",
      businessDate: "",
      description,
      total,
      paidCash: total,
      paidMobile: 0,
    });
  const mobileSale = (daysAgo: number, description: string, total: number) =>
    add(daysAgo, {
      type: "sale",
      businessDate: "",
      description,
      total,
      paidCash: 0,
      paidMobile: total,
    });

  add(13, { type: "openingDebt", businessDate: "", customerId: haji.id, amount: 8000 });
  add(13, { type: "openingDebt", businessDate: "", customerId: zainab.id, amount: 3700 });

  const items: [string, number][] = [
    ["Mchele 2kg", 6400],
    ["Sukari 1kg", 3200],
    ["Mkate", 500],
    ["Maji ya Kilimanjaro", 1000],
    ["Mafuta ya kupikia 1L", 5500],
    ["Unga wa ngano 1kg", 2600],
    ["Soda", 1000],
  ];
  for (let day = 12; day >= 0; day--) {
    items.forEach(([description, total], i) => {
      if ((day + i) % 3 === 0) cashSale(day, description, total);
      else if ((day + i) % 5 === 0) mobileSale(day, description, total);
    });
    if (day % 4 === 0) {
      add(day, {
        type: "expense",
        businessDate: "",
        description: "Usafiri",
        amount: 6000,
        method: "cash",
        category: "running",
      });
    }
  }

  add(10, {
    type: "expense",
    businessDate: "",
    description: "Bidhaa kutoka Darajani",
    amount: 85000,
    method: "mobile",
    category: "stock",
  });
  add(7, { type: "transfer", businessDate: "", amount: 30000, from: "cash", to: "mobile" });
  add(5, {
    type: "sale",
    businessDate: "",
    description: "Mafuta na sukari",
    total: 8700,
    paidCash: 0,
    paidMobile: 0,
    customerId: ali.id,
  });
  add(3, {
    type: "repayment",
    businessDate: "",
    customerId: haji.id,
    amount: 3000,
    method: "cash",
  });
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
  add(0, {
    type: "expense",
    businessDate: "",
    description: "Umeme (LUKU)",
    amount: 10000,
    method: "cash",
    category: "running",
  });
  add(0, {
    type: "sale",
    businessDate: "",
    description: "Mchele na sukari",
    total: 12500,
    paidCash: 2500,
    paidMobile: 0,
    customerId: zainab.id,
  });

  return { shop, customers: [zainab, haji, ali], records };
}
