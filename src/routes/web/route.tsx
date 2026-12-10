import { Link, Navigate, Outlet, createFileRoute, useRouterState } from "@tanstack/react-router";
import {
  LayoutDashboard,
  LogOut,
  Menu,
  ReceiptText,
  Settings,
  Package,
  Upload,
  UserCog,
  Truck,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { useState } from "react";
import { Initials } from "@/components/layout";
import { addDays, businessDate } from "@/domain/dates";
import { formatDate, sw } from "@/i18n/sw";
import { cn } from "@/lib/utils";
import { ADMIN_URL, can, type Role } from "@/web/api";
import { useSession } from "@/web/session";
import { Loading, WebButton, WebDialog } from "@/web/ui";

export const Route = createFileRoute("/web")({
  head: () => ({ meta: [{ title: sw.web.title }] }),
  component: WebGate,
});

/** Pages shown without logging in. */
const OPEN_PAGES = new Set(["/web/login", "/web/signup", "/web/forgot", "/web/reset"]);

type MenuItem = {
  to: string;
  label: string;
  icon: LucideIcon;
  allowed: (role: Role) => boolean;
};

const MENU: MenuItem[] = [
  { to: "/web", label: sw.web.menu.overview, icon: LayoutDashboard, allowed: can.readAll },
  { to: "/web/records", label: sw.web.menu.records, icon: ReceiptText, allowed: () => true },
  { to: "/web/customers", label: sw.web.menu.customers, icon: Users, allowed: () => true },
  { to: "/web/suppliers", label: sw.web.menu.suppliers, icon: Truck, allowed: can.readAll },
  { to: "/web/products", label: sw.web.menu.products, icon: Package, allowed: () => true },
  { to: "/web/closing", label: sw.web.menu.closing, icon: Wallet, allowed: () => true },
  { to: "/web/staff", label: sw.web.menu.staff, icon: UserCog, allowed: can.manageShop },
  { to: "/web/import", label: sw.web.menu.import, icon: Upload, allowed: can.manageShop },
  { to: "/web/settings", label: sw.web.menu.settings, icon: Settings, allowed: () => true },
];

function WebGate() {
  const session = useSession();
  // The page being shown, not the address: right after a redirect the address is
  // already the new one while the old page is still shown, and an old shop page
  // rendered without a shop would fail.
  const pathname = useRouterState({
    select: (s) => (s.matches.at(-1)?.pathname ?? s.location.pathname).replace(/\/$/, ""),
  });

  if (OPEN_PAGES.has(pathname)) {
    if (session.status === "in") return <Navigate to="/web" replace />;
    return <Outlet />;
  }
  if (session.status === "loading") return <Loading />;
  if (session.status === "out") return <Navigate to="/web/login" replace />;
  if (!session.shop) return <ShopChooser />;
  return <WebLayout />;
}

/** After login: pick one of the user's shops, or explain why there is none. */
function ShopChooser() {
  const { me, chooseShop, logout } = useSession();
  const shops = me?.shops ?? [];
  return (
    <main className="mx-auto grid min-h-screen max-w-md content-center px-5 py-10">
      <h1 className="text-2xl font-bold text-foreground">
        {shops.length ? sw.web.chooseShop : sw.web.title}
      </h1>
      {shops.length === 0 && (
        <p className="mt-3 text-sm text-muted-foreground">
          {me?.user.isStaff ? sw.web.staffNoShop : sw.web.noShop}
        </p>
      )}
      <ul className="mt-5 space-y-2">
        {shops.map((shop) => (
          <li key={shop.id}>
            <button
              type="button"
              onClick={() => chooseShop(shop.id)}
              className="sheet flex min-h-16 w-full items-center gap-3 rounded-[20px] p-3 text-left"
            >
              <Initials name={shop.name} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-bold text-foreground">{shop.name}</span>
                <span className="block truncate text-sm text-muted-foreground">
                  {sw.web.roles[shop.role]}
                  {shop.location ? ` · ${shop.location}` : ""}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-6 flex flex-wrap gap-2">
        {me?.user.isStaff && (
          <a
            href={ADMIN_URL}
            className="inline-flex min-h-11 items-center rounded-[14px] bg-primary px-4 text-sm font-bold text-primary-foreground"
          >
            {sw.web.adminLink}
          </a>
        )}
        <WebButton onClick={() => void logout()}>{sw.web.logout}</WebButton>
      </div>
    </main>
  );
}

function WebLayout() {
  const { shop, me, logout } = useSession();
  const [menuOpen, setMenuOpen] = useState(false);
  if (!shop || !me) return null;
  const items = MENU.filter((item) => item.allowed(shop.role));

  const menu = (
    <nav aria-label={sw.web.title} className="flex h-full flex-col">
      <div className="flex items-center gap-3 px-2">
        <Initials name={shop.name} />
        <div className="min-w-0">
          <p className="truncate font-bold text-foreground">{shop.name}</p>
          <p className="truncate text-xs text-muted-foreground">
            {sw.web.roles[shop.role]} · {me.user.name || me.user.email}
          </p>
        </div>
      </div>
      <ul className="mt-6 space-y-1">
        {items.map((item) => (
          <li key={item.to}>
            <Link
              to={item.to}
              activeOptions={{ exact: item.to === "/web" }}
              onClick={() => setMenuOpen(false)}
              className="flex min-h-11 items-center gap-3 rounded-[14px] px-3 text-sm font-semibold text-muted-foreground hover:bg-muted hover:text-foreground"
              activeProps={{ className: "bg-primary/10 !text-primary" }}
            >
              <item.icon className="h-[18px] w-[18px] shrink-0" aria-hidden />
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
      <button
        type="button"
        onClick={() => void logout()}
        className="mt-auto flex min-h-11 items-center gap-3 rounded-[14px] px-3 text-sm font-semibold text-muted-foreground hover:bg-muted hover:text-foreground"
      >
        <LogOut className="h-[18px] w-[18px]" aria-hidden />
        {sw.web.logout}
      </button>
    </nav>
  );

  return (
    <div className="min-h-screen bg-background lg:grid lg:grid-cols-[260px_1fr]">
      <aside className="sticky top-0 hidden h-screen border-r border-border bg-card p-4 lg:block print:hidden">
        {menu}
      </aside>
      <div className="min-w-0">
        <div className="sticky top-0 z-30 flex items-center gap-3 border-b border-border bg-card/95 px-4 py-2 backdrop-blur lg:hidden print:hidden">
          <button
            type="button"
            aria-label={sw.web.menuOpen}
            onClick={() => setMenuOpen(true)}
            className="grid h-11 w-11 place-items-center rounded-full bg-muted"
          >
            <Menu className="h-5 w-5" aria-hidden />
          </button>
          <p className="min-w-0 truncate font-bold text-foreground">{shop.name}</p>
        </div>
        {!shop.isActive && (
          <p
            role="status"
            className="border-b border-deni/30 bg-deni-soft px-4 py-3 text-sm font-semibold text-deni print:hidden"
          >
            {sw.web.suspended}
          </p>
        )}
        {shop.package.endsOn && shop.package.endsOn <= addDays(businessDate(), 7) && (
          <p
            role="status"
            className="border-b border-deni/30 bg-deni-soft px-4 py-3 text-sm font-semibold text-deni print:hidden"
          >
            {sw.package.endsSoon(formatDate(shop.package.endsOn))}
          </p>
        )}
        <main className={cn("mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8")}>
          <Outlet />
        </main>
      </div>
      <WebDialog open={menuOpen} onOpenChange={setMenuOpen} title={sw.web.title}>
        <div className="min-h-[60vh] pb-2">{menu}</div>
      </WebDialog>
    </div>
  );
}
