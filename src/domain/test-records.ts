// Builders for tests only. Each returns a valid, active record with sensible
// defaults; override any field.
import type {
  DayClosing,
  Expense,
  OpeningDebt,
  Repayment,
  Sale,
  SupplierPayment,
  Transfer,
  Withdrawal,
} from "./records";

let n = 0;
const base = (businessDate: string) => ({
  id: `r${++n}`,
  shopId: "shop1",
  businessDate,
  createdAt: `${businessDate}T09:00:00.000Z`,
});

export const sale = (date: string, o: Partial<Sale> = {}): Sale => ({
  ...base(date),
  type: "sale",
  description: "Mchele 2kg",
  total: 6400,
  paidCash: 6400,
  paidMobile: 0,
  ...o,
});

export const openingDebt = (date: string, o: Partial<OpeningDebt> = {}): OpeningDebt => ({
  ...base(date),
  type: "openingDebt",
  customerId: "zainab",
  amount: 10000,
  ...o,
});

export const repayment = (date: string, o: Partial<Repayment> = {}): Repayment => ({
  ...base(date),
  type: "repayment",
  customerId: "zainab",
  amount: 3000,
  method: "cash",
  ...o,
});

export const expense = (date: string, o: Partial<Expense> = {}): Expense => ({
  ...base(date),
  type: "expense",
  description: "Umeme (LUKU)",
  amount: 10000,
  method: "cash",
  category: "running",
  ...o,
});

export const cashWithdrawal = (date: string, amount = 5000): Withdrawal => ({
  ...base(date),
  type: "withdrawal",
  description: "Matumizi ya nyumbani",
  amount,
  form: "money",
  method: "cash",
});

export const goodsWithdrawal = (date: string, amount = 2600): Withdrawal => ({
  ...base(date),
  type: "withdrawal",
  description: "Unga kwa nyumbani",
  amount,
  form: "goods",
});

export const transfer = (date: string, o: Partial<Transfer> = {}): Transfer => ({
  ...base(date),
  type: "transfer",
  amount: 20000,
  from: "cash",
  to: "mobile",
  ...o,
});

export const closing = (date: string, o: Partial<DayClosing> = {}): DayClosing => ({
  ...base(date),
  type: "dayClosing",
  expectedCash: 0,
  countedCash: 0,
  ...o,
});

export const supplierPayment = (
  date: string,
  o: Partial<SupplierPayment> = {},
): SupplierPayment => ({
  ...base(date),
  type: "supplierPayment",
  supplierId: "bakhresa",
  amount: 5000,
  method: "mobile",
  ...o,
});
