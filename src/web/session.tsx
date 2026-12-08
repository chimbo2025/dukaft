/**
 * Who is logged in to the web system, and which of their shops is open.
 * The login token is kept in this browser until logout or until it expires.
 */
import { useQueryClient } from "@tanstack/react-query";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { toast } from "sonner";
import { sw } from "@/i18n/sw";
import { request, storedShop, storedToken, whenSessionEnds, type Me, type WebShop } from "./api";

type Session = {
  status: "loading" | "out" | "in";
  me: Me | null;
  /** The open shop, or null when the user has none or has not chosen yet. */
  shop: WebShop | null;
  login: (email: string, password: string) => Promise<void>;
  signup: (body: unknown) => Promise<void>;
  logout: () => Promise<void>;
  chooseShop: (id: string) => void;
  refresh: () => Promise<void>;
};

const SessionContext = createContext<Session | null>(null);

type LoginResponse = Me & { token: string; expiresAt: string };

export function WebSessionProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<Session["status"]>("loading");
  const [me, setMe] = useState<Me | null>(null);
  const [shopId, setShopId] = useState<string | null>(null);

  const signedOut = useCallback(() => {
    setMe(null);
    setStatus("out");
    queryClient.clear();
  }, [queryClient]);

  const accept = useCallback((data: Me) => {
    setMe(data);
    setStatus("in");
    const saved = storedShop.get();
    const pick =
      data.shops.find((s) => s.id === saved) ?? (data.shops.length === 1 ? data.shops[0] : null);
    setShopId(pick?.id ?? null);
    storedShop.set(pick?.id ?? null);
  }, []);

  const refresh = useCallback(async () => {
    if (!storedToken.get()) {
      signedOut();
      return;
    }
    try {
      accept(await request<Me>("auth/me"));
    } catch {
      // A network failure keeps the token; a refused one was removed by request().
      if (!storedToken.get()) signedOut();
      else setStatus("out");
    }
  }, [accept, signedOut]);

  useEffect(() => {
    whenSessionEnds(() => {
      toast.error(sw.web.sessionEnded);
      signedOut();
    });
    void refresh();
  }, [refresh, signedOut]);

  const value = useMemo<Session>(
    () => ({
      status,
      me,
      shop: me?.shops.find((s) => s.id === shopId) ?? null,
      async login(email, password) {
        const data = await request<LoginResponse>("auth/login", { body: { email, password } });
        storedToken.set(data.token);
        queryClient.clear();
        accept(data);
      },
      async signup(body) {
        const data = await request<LoginResponse>("auth/signup", { body });
        storedToken.set(data.token);
        queryClient.clear();
        accept(data);
      },
      async logout() {
        try {
          await request("auth/logout", { method: "POST" });
        } catch {
          // Logging out on this browser matters more than telling the server.
        }
        storedToken.set(null);
        storedShop.set(null);
        signedOut();
      },
      chooseShop(id) {
        storedShop.set(id);
        setShopId(id);
        queryClient.clear();
      },
      refresh,
    }),
    [status, me, shopId, accept, queryClient, refresh, signedOut],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): Session {
  const session = useContext(SessionContext);
  if (!session) throw new Error("useSession outside WebSessionProvider");
  return session;
}

/** The open shop; only for screens shown after a shop is chosen. */
export function useShop(): WebShop {
  const { shop } = useSession();
  if (!shop) throw new Error("No shop is open");
  return shop;
}
