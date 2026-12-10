/**
 * Talks to the backend (the dukaft-backend repository). Only the web screens
 * under /web use it; the phone screens keep working offline from IndexedDB.
 *
 * The server's address comes from VITE_API_URL at build time, and defaults to
 * the Django server on this computer.
 */
import type { Customer, LedgerRecord, Product, Supplier } from "@/domain/records";
import { recordErrorText, serverErrorText } from "@/i18n/sw";
import type { DraftAnswer } from "@/sync/engine";

export const API_URL = (
  (import.meta.env["VITE_API_URL"] as string | undefined) ?? "http://localhost:8000/api/v1"
).replace(/\/$/, "");

/** The admin panel for platform staff, next to the API on the same server. */
export const ADMIN_URL = API_URL.replace(/\/api\/v1$/, "") + "/admin/";

const TOKEN_KEY = "dukaledger.web.token";
const SHOP_KEY = "dukaledger.web.shop";

export type Role = "owner" | "manager" | "employee";

export type Feature = "sync" | "web_records" | "staff" | "reports" | "statements" | "assistant";

/** The shop's package (docs/06-admin-packages.md). `endsOn` is sent to owners only. */
export type Package = {
  code: string;
  name: string;
  features: Feature[];
  limits: { staff: number | null; phones: number | null };
  endsOn?: string | null;
};

export type Billing = {
  package: Package;
  subscriptions: { package: string; startsOn: string; endsOn: string }[];
  payments: {
    id: number;
    paidOn: string;
    amount: number;
    method: string;
    reference: string;
    package: string;
    months: number;
    startsOn: string;
    endsOn: string;
  }[];
};

export type WebShop = {
  id: string;
  name: string;
  location: string;
  openingCash: number;
  openingDate: string;
  createdAt: string;
  isActive: boolean;
  /** Out of every 100 shillings of sales, how many are profit; null until set. */
  margin: number | null;
  role: Role;
  package: Package;
};

export type Me = {
  user: { id: number; email: string; name: string; isStaff: boolean };
  shops: WebShop[];
};

type Person = { id: number; name: string; email: string } | null;

/** A record as the server sends it: the phone's shape, plus who and when. */
export type ApiRecord = LedgerRecord & {
  receivedAt: string;
  recordedBy: Person;
  voidedBy?: Person;
  replacedBy?: string[];
  customerName?: string;
};

export type ApiCustomer = Customer & { balance: number };
/** A product with its stock on hand, which the server works out (only when it tracks stock). */
export type ApiProduct = Product & { stock?: number };

/** A supplier with what the shop still owes them. */
export type ApiSupplier = Supplier & { owed: number };

export type { DraftAnswer };

/** A sentence and its draft, carried into the add form. */
export type WordsDraft = { text: string; answer: DraftAnswer };

/** A phone linked to the shop (docs/04-sync.md). */
export type Device = {
  id: string;
  name: string;
  user: { name: string; email: string } | null;
  lastSyncAt: string | null;
  recordsReceived: number;
  since: string;
};

export type Summary = {
  from: string;
  to: string;
  total: Totals;
  days: (Totals & { date: string })[];
  topItems: { description: string; total: number }[];
  salesCount: number;
  debts: { total: number; customers: number };
  cashToday: number;
  closedDays: number;
  margin: number | null;
  realProfit?: ApiRealProfit;
  /** What the shop owes suppliers; owners and managers only. */
  suppliersOwed?: { total: number; suppliers: number };
};

export type Totals = {
  sales: number;
  creditGiven: number;
  repayments: number;
  runningExpenses: number;
  stockPurchases: number;
  householdMoney: number;
  householdGoods: number;
  transfers: number;
  cashIn: number;
  cashOut: number;
  mobileIn: number;
  mobileOut: number;
  moneyIn: number;
  moneyOut: number;
  /** In the range's total only: sales × margin − running expenses; null without a margin. */
  estimatedProfit?: number | null;
};

/** Profit of the sales that name a product with a cost (docs/11-stock-follow-ups.md). */
export type ApiRealProfit = { profit: number; counted: number; leftOut: number; soldTotal: number };

export type CashPosition = {
  date: string;
  start: number;
  lastClosingDate: string | null;
  expected: number;
  breakdown: {
    sales: number;
    repayments: number;
    transfersIn: number;
    expenses: number;
    household: number;
    transfersOut: number;
  };
  closing: LedgerRecord | null;
};

export type Member = {
  id: number;
  userId: number;
  email: string;
  name: string;
  role: Role;
  isActive: boolean;
  lastLogin: string | null;
  since: string;
};

export type Statement = {
  shop: Omit<WebShop, "role">;
  customer: ApiCustomer;
  lines: { record: LedgerRecord; change: number; balance: number }[];
  printedAt: string;
};

export type ImportReport = {
  customersAdded: number;
  customersSkipped: number;
  recordsAdded: number;
  recordsSkipped: number;
  rejected: { id: string | null; errors: string[] }[];
  openingUpdated: boolean;
};

/** A failed request. `codes` are the server's error codes; `messages` are in Swahili. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly codes: string[],
  ) {
    super(codes.join(", "));
  }

  get messages(): string[] {
    return errorMessages(this.codes);
  }
}

export function errorMessages(codes: readonly string[]): string[] {
  const texts = codes.map(
    (code) =>
      serverErrorText[code] ??
      (recordErrorText as Record<string, string>)[code] ??
      serverErrorText["unknown"]!,
  );
  return [...new Set(texts)];
}

/** Swahili messages for any error thrown by a request. */
export function messagesOf(error: unknown): string[] {
  return error instanceof ApiError ? error.messages : [serverErrorText["unknown"]!];
}

export const storedToken = {
  get: () => (typeof localStorage === "undefined" ? null : localStorage.getItem(TOKEN_KEY)),
  set: (token: string | null) =>
    token ? localStorage.setItem(TOKEN_KEY, token) : localStorage.removeItem(TOKEN_KEY),
};

export const storedShop = {
  get: () => (typeof localStorage === "undefined" ? null : localStorage.getItem(SHOP_KEY)),
  set: (id: string | null) =>
    id ? localStorage.setItem(SHOP_KEY, id) : localStorage.removeItem(SHOP_KEY),
};

/** Called when the server says the login is no longer valid. */
let onSessionEnded: () => void = () => {};
export function whenSessionEnds(callback: () => void) {
  onSessionEnded = callback;
}

export async function request<T>(
  path: string,
  options: { method?: string; body?: unknown; form?: FormData } = {},
): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  const token = storedToken.get();
  if (token) headers["Authorization"] = `Token ${token}`;
  let body: BodyInit | null = null;
  if (options.form) body = options.form;
  else if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(options.body);
  }

  let response: Response;
  try {
    response = await fetch(`${API_URL}/${path}`, {
      method: options.method ?? (body ? "POST" : "GET"),
      headers,
      body,
    });
  } catch {
    throw new ApiError(0, ["network"]);
  }
  if (response.status === 204) return undefined as T;
  const data = (await response.json().catch(() => ({}))) as {
    errors?: string[];
    detail?: string;
  };
  if (response.ok) return data as T;

  let codes = data.errors ?? (data.detail ? [data.detail] : ["unknown"]);
  if (response.status === 429) codes = ["throttled"];
  if (response.status === 401 && token) {
    storedToken.set(null);
    onSessionEnded();
  }
  // Django REST framework's own messages are English sentences; keep only our codes.
  codes = codes.map((c) => (/^[a-z_]+$/.test(c) ? c : "unknown"));
  throw new ApiError(response.status, codes);
}

/** Builds a query string, leaving out empty values. */
export function query(params: Record<string, string | number | boolean | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "" && value !== false) search.set(key, String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : "";
}

/** Whether the shop's package includes a feature. The server checks too. */
export function has(shop: Pick<WebShop, "package">, feature: Feature): boolean {
  return shop.package.features.includes(feature);
}

export const can = {
  readAll: (role: Role) => role === "owner" || role === "manager",
  correct: (role: Role) => role === "owner" || role === "manager",
  manageShop: (role: Role) => role === "owner",
};
