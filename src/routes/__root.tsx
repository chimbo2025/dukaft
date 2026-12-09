import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useRouterState,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { LedgerProvider, useLedger } from "@/store/ledger";
import { SetupScreen } from "@/features/setup/SetupScreen";
import { RestoreButton } from "@/features/backup/RestoreButton";
import { Toaster } from "@/components/ui/sonner";
import { sw } from "@/i18n/sw";
import { BottomNav } from "@/components/BottomNav";
import { themeBootScript } from "@/lib/theme";
import { registerServiceWorker } from "@/pwa/register";
import { cn } from "@/lib/utils";
import { WebSessionProvider } from "@/web/session";
import { SyncProvider } from "@/sync/provider";
import { LockGate } from "@/features/lock/LockGate";

/** Screens drawn in the navy wallet style of the prototype. */
const BANK_PAGES = new Set(["/customers", "/reports"]);
/** The bottom bar shows only on the main tabs and the "add" picker. */
const TAB_PAGES = new Set(["/", "/records", "/customers", "/reports", "/add"]);

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">{sw.pages.notFoundTitle}</h2>
        <p className="mt-2 text-sm text-muted-foreground">{sw.pages.notFoundBody}</p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            {sw.nav.home}
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: Error; reset: () => void }) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          {sw.pages.errorTitle}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">{sw.pages.errorBody}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            {sw.pages.retry}
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            {sw.nav.home}
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { name: "theme-color", content: "#f6f8fb" },
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-title", content: sw.appName },
      { title: sw.appName },
      {
        name: "description",
        content: sw.appDescription,
      },
      { property: "og:title", content: sw.appName },
      { property: "og:description", content: sw.appShortDescription },
      { property: "og:type", content: "website" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap",
      },
      { rel: "icon", href: "/favicon.ico", type: "image/x-icon" },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "apple-touch-icon", href: "/icons/apple-touch-icon.png" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="sw" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootScript }} />
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

/** Waits for the phone's data, asks for shop details once, then shows the app. */
function AppShell() {
  const { status, shop } = useLedger();
  const { pathname, hasType } = useRouterState({
    select: (s) => ({
      pathname: s.location.pathname.replace(/\/$/, "") || "/",
      hasType:
        "type" in (s.location.search as object) || "replaces" in (s.location.search as object),
    }),
    structuralSharing: true,
  });
  const bank = BANK_PAGES.has(pathname);
  const withNav = TAB_PAGES.has(pathname) && !(pathname === "/add" && hasType);
  if (status === "loading") {
    return (
      <div className="grid min-h-screen place-items-center bg-background" aria-busy="true">
        <img
          src="/icons/icon-192.png"
          alt={sw.common.loading}
          className="h-16 w-16 animate-pulse rounded-2xl"
        />
      </div>
    );
  }
  if (status === "unavailable") {
    return (
      <div className="mx-auto grid min-h-screen max-w-md place-items-center px-6 text-center">
        <div>
          <h1 className="text-xl font-extrabold text-foreground">{sw.errors.loadFailed}</h1>
          <p className="mt-2 text-sm text-muted-foreground">{sw.errors.storageUnavailable}</p>
        </div>
      </div>
    );
  }
  if (!shop) return <SetupScreen restore={<RestoreButton />} />;
  return (
    <div className={cn("min-h-screen", bank && "bank bank-bg text-foreground")}>
      <div className={cn("mx-auto min-h-screen w-full max-w-md", withNav ? "pb-32" : "pb-8")}>
        {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
        <Outlet />
      </div>
      {withNav && <BottomNav bank={bank} />}
    </div>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  useEffect(() => registerServiceWorker(), []);
  const web = useRouterState({ select: (s) => /^\/web(\/|$)/.test(s.location.pathname) });

  // The web system logs in to the server; it does not use the phone's shop.
  if (web) {
    return (
      <QueryClientProvider client={queryClient}>
        <WebSessionProvider>
          <Outlet />
          <Toaster position="top-center" containerAriaLabel={sw.pages.notifications} />
        </WebSessionProvider>
      </QueryClientProvider>
    );
  }

  return (
    <QueryClientProvider client={queryClient}>
      <LedgerProvider>
        <SyncProvider>
          <LockGate>
            <AppShell />
          </LockGate>
          <Toaster position="top-center" containerAriaLabel={sw.pages.notifications} />
        </SyncProvider>
      </LedgerProvider>
    </QueryClientProvider>
  );
}
