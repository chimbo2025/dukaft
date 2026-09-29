import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { sampleEntries, type Entry } from "@/data/entries";

type LedgerContext = {
  entries: Entry[];
  addEntry: (e: Omit<Entry, "id">) => void;
  markPaid: (id: string) => void;
};

const Ctx = createContext<LedgerContext | null>(null);

export function LedgerProvider({ children }: { children: ReactNode }) {
  const [entries, setEntries] = useState<Entry[]>(sampleEntries);

  const addEntry = useCallback((e: Omit<Entry, "id">) => {
    setEntries((prev) => [{ ...e, id: `n${Date.now()}` }, ...prev]);
  }, []);

  const markPaid = useCallback((id: string) => {
    setEntries((prev) => prev.map((e) => (e.id === id ? { ...e, status: "paid" } : e)));
  }, []);

  const value = useMemo(() => ({ entries, addEntry, markPaid }), [entries, addEntry, markPaid]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useLedger() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useLedger must be used inside LedgerProvider");
  return ctx;
}
