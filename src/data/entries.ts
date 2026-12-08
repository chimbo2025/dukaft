import { addDays, businessDate } from "@/domain/dates";

export type EntryType = "sale" | "expense" | "deni";

export type Entry = {
  id: string;
  type: EntryType;
  item: string;
  amount: number;
  customer?: string;
  date: string; // YYYY-MM-DD
  status: "paid" | "unpaid";
};

export const SHOP_NAME = "Duka la Mama Fatma";
export const SHOP_LOCATION = "Mwanakwerekwe, Unguja";

export { formatTsh } from "@/domain/money";

/** Today in shop time. */
export function todayISO(): string {
  return businessDate();
}

function dayAgo(days: number): string {
  return addDays(businessDate(), -days);
}

let seq = 0;
const id = () => `e${++seq}`;

export const typeLabels: Record<EntryType, string> = {
  sale: "Mauzo (Sale)",
  expense: "Matumizi (Expense)",
  deni: "Deni (Debt)",
};

export const sampleEntries: Entry[] = [
  // today
  { id: id(), type: "sale", item: "Mchele 2kg", amount: 6400, date: dayAgo(0), status: "paid" },
  { id: id(), type: "sale", item: "Sukari 1kg", amount: 3200, date: dayAgo(0), status: "paid" },
  { id: id(), type: "sale", item: "Mkate", amount: 500, date: dayAgo(0), status: "paid" },
  {
    id: id(),
    type: "sale",
    item: "Maji ya Kilimanjaro",
    amount: 1000,
    date: dayAgo(0),
    status: "paid",
  },
  {
    id: id(),
    type: "expense",
    item: "Umeme (LUKU)",
    amount: 10000,
    date: dayAgo(0),
    status: "paid",
  },
  {
    id: id(),
    type: "deni",
    item: "Mchele na sukari",
    amount: 12500,
    customer: "Bi Zainab",
    date: dayAgo(0),
    status: "unpaid",
  },

  {
    id: id(),
    type: "sale",
    item: "Mafuta ya kupikia 1L",
    amount: 5500,
    date: dayAgo(1),
    status: "paid",
  },
  {
    id: id(),
    type: "sale",
    item: "Unga wa ngano 1kg",
    amount: 2600,
    date: dayAgo(1),
    status: "paid",
  },
  { id: id(), type: "sale", item: "Soda", amount: 1000, date: dayAgo(1), status: "paid" },
  { id: id(), type: "expense", item: "Usafiri", amount: 6000, date: dayAgo(1), status: "paid" },
  {
    id: id(),
    type: "deni",
    item: "Unga",
    amount: 8000,
    customer: "Mzee Haji",
    date: dayAgo(1),
    status: "unpaid",
  },

  { id: id(), type: "sale", item: "Mchele 2kg", amount: 6400, date: dayAgo(2), status: "paid" },
  { id: id(), type: "sale", item: "Mkate", amount: 500, date: dayAgo(2), status: "paid" },
  { id: id(), type: "sale", item: "Sukari 1kg", amount: 3200, date: dayAgo(2), status: "paid" },
  {
    id: id(),
    type: "expense",
    item: "Stock from Darajani market",
    amount: 85000,
    date: dayAgo(3),
    status: "paid",
  },

  {
    id: id(),
    type: "sale",
    item: "Maji ya Kilimanjaro",
    amount: 1000,
    date: dayAgo(3),
    status: "paid",
  },
  { id: id(), type: "sale", item: "Soda", amount: 1000, date: dayAgo(3), status: "paid" },
  {
    id: id(),
    type: "deni",
    item: "Mafuta",
    amount: 4500,
    customer: "Ali Juma",
    date: dayAgo(4),
    status: "unpaid",
  },
  { id: id(), type: "sale", item: "Mchele 2kg", amount: 6400, date: dayAgo(4), status: "paid" },
  {
    id: id(),
    type: "sale",
    item: "Unga wa ngano 1kg",
    amount: 2600,
    date: dayAgo(5),
    status: "paid",
  },

  { id: id(), type: "sale", item: "Mkate", amount: 500, date: dayAgo(6), status: "paid" },
  { id: id(), type: "sale", item: "Sukari 1kg", amount: 3200, date: dayAgo(7), status: "paid" },
  {
    id: id(),
    type: "expense",
    item: "Umeme (LUKU)",
    amount: 10000,
    date: dayAgo(8),
    status: "paid",
  },
  {
    id: id(),
    type: "sale",
    item: "Mafuta ya kupikia 1L",
    amount: 5500,
    date: dayAgo(9),
    status: "paid",
  },
  { id: id(), type: "sale", item: "Mchele 2kg", amount: 6400, date: dayAgo(11), status: "paid" },

  {
    id: id(),
    type: "deni",
    item: "Sukari na mkate",
    amount: 3700,
    customer: "Bi Zainab",
    date: dayAgo(12),
    status: "paid",
  },
  {
    id: id(),
    type: "expense",
    item: "Stock from Darajani market",
    amount: 85000,
    date: dayAgo(14),
    status: "paid",
  },
  { id: id(), type: "sale", item: "Soda", amount: 1000, date: dayAgo(16), status: "paid" },
  { id: id(), type: "sale", item: "Mchele 2kg", amount: 6400, date: dayAgo(18), status: "paid" },
  {
    id: id(),
    type: "sale",
    item: "Unga wa ngano 1kg",
    amount: 2600,
    date: dayAgo(21),
    status: "paid",
  },
  { id: id(), type: "expense", item: "Usafiri", amount: 6000, date: dayAgo(24), status: "paid" },
  {
    id: id(),
    type: "sale",
    item: "Maji ya Kilimanjaro",
    amount: 1000,
    date: dayAgo(27),
    status: "paid",
  },
];
