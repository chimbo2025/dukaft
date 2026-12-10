import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { addDays } from "@/domain/dates";
import type { Customer, Supplier } from "@/domain/records";
import { createIndexedDbStore, requestPersistentStorage } from "@/storage/indexeddb";
import { createLedger, type Ledger } from "@/storage/ledger-service";
import type { LedgerStore } from "@/storage/store";

export type LedgerStatus = "loading" | "ready" | "unavailable";

const Ctx = createContext<{ ledger: Ledger; status: LedgerStatus } | null>(null);

/**
 * Loads the shop's ledger from the phone once the page is running in the
 * browser. Server rendering always sees "loading": the data lives only on
 * the phone.
 */
export function LedgerProvider({ children, store }: { children: ReactNode; store?: LedgerStore }) {
  const [ledger] = useState(() => createLedger(store ?? createIndexedDbStore()));
  const [status, setStatus] = useState<LedgerStatus>("loading");

  useEffect(() => {
    let cancelled = false;
    ledger.load().then(
      () => {
        if (cancelled) return;
        setStatus("ready");
        if (ledger.getData().shop) void requestPersistentStorage();
      },
      (error: unknown) => {
        console.error(error);
        if (!cancelled) setStatus("unavailable");
      },
    );
    return () => {
      cancelled = true;
    };
  }, [ledger]);

  const value = useMemo(() => ({ ledger, status }), [ledger, status]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

function useLedgerContext() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useLedger must be used inside LedgerProvider");
  return ctx;
}

/** The shop's data and the actions that change it. */
export function useLedger() {
  const { ledger, status } = useLedgerContext();
  const data = useSyncExternalStore(ledger.subscribe, ledger.getData, ledger.getData);
  return { ...data, status, ledger };
}

/** Shop's today and yesterday, refreshed every minute so the day rolls over at midnight. */
export function useToday() {
  const { ledger } = useLedgerContext();
  const [today, setToday] = useState(ledger.today);
  useEffect(() => {
    const timer = setInterval(() => setToday(ledger.today()), 60_000);
    return () => clearInterval(timer);
  }, [ledger]);
  return { today, yesterday: addDays(today, -1) };
}

export function useCustomerMap(): Map<string, Customer> {
  const { customers } = useLedger();
  return useMemo(() => new Map(customers.map((c) => [c.id, c])), [customers]);
}

export function useSupplierMap(): Map<string, Supplier> {
  const { suppliers } = useLedger();
  return useMemo(() => new Map(suppliers.map((s) => [s.id, s])), [suppliers]);
}
