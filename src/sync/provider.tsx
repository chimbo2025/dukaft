import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { useLedger } from "@/store/ledger";
import { API_URL } from "@/web/api";
import { createSync, pendingCount, type SyncEngine } from "./engine";

const Ctx = createContext<SyncEngine | null>(null);

/** How long after a change on the phone it is sent. */
const AFTER_CHANGE_MS = 3_000;
/** How often to sync while the app is open. */
const EVERY_MS = 60_000;

/**
 * Runs sync while the app is open: when it opens, every minute, a few
 * seconds after a change, and when the connection comes back. Does nothing
 * until the phone is linked in Settings.
 */
export function SyncProvider({ children }: { children: ReactNode }) {
  const { ledger, status } = useLedger();
  const [engine] = useState(() => createSync({ ledger, apiUrl: API_URL }));

  useEffect(() => {
    if (status !== "ready") return;
    const syncIfLinked = () => {
      if (engine.getSnapshot().link && navigator.onLine !== false) void engine.syncNow();
    };
    let timer: ReturnType<typeof setTimeout> | undefined;
    const afterChange = () => {
      const link = engine.getSnapshot().link;
      if (!link || pendingCount(ledger.getData(), link) === 0) return;
      clearTimeout(timer);
      timer = setTimeout(syncIfLinked, AFTER_CHANGE_MS);
    };
    const visible = () => {
      if (document.visibilityState === "visible") syncIfLinked();
    };

    syncIfLinked();
    const every = setInterval(syncIfLinked, EVERY_MS);
    const unsubscribe = ledger.subscribe(afterChange);
    window.addEventListener("online", syncIfLinked);
    document.addEventListener("visibilitychange", visible);
    return () => {
      clearTimeout(timer);
      clearInterval(every);
      unsubscribe();
      window.removeEventListener("online", syncIfLinked);
      document.removeEventListener("visibilitychange", visible);
    };
  }, [engine, ledger, status]);

  return <Ctx.Provider value={engine}>{children}</Ctx.Provider>;
}

/** The link, whether a sync is running, and how many changes wait to be sent. */
export function useSync() {
  const engine = useContext(Ctx);
  if (!engine) throw new Error("useSync must be used inside SyncProvider");
  const { link, syncing } = useSyncExternalStore(
    engine.subscribe,
    engine.getSnapshot,
    engine.getSnapshot,
  );
  const data = useLedger();
  const pending = useMemo(
    () =>
      pendingCount(
        {
          shop: data.shop,
          customers: data.customers,
          products: data.products,
          suppliers: data.suppliers,
          records: data.records,
        },
        link,
      ),
    [data.shop, data.customers, data.products, data.suppliers, data.records, link],
  );
  return { engine, link, syncing, pending };
}

/** Role on a linked phone; null when the phone is not linked (it can do everything). */
export function useSyncRole() {
  const engine = useContext(Ctx);
  const snapshot = useSyncExternalStore(
    engine?.subscribe ?? noSubscribe,
    engine?.getSnapshot ?? noSnapshot,
    engine?.getSnapshot ?? noSnapshot,
  );
  return snapshot.link?.role ?? null;
}

const noSubscribe = () => () => {};
const emptySnapshot = { link: null, syncing: false };
const noSnapshot = () => emptySnapshot;
