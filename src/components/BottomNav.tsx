import { Link } from "@tanstack/react-router";
import { BarChart3, Home, List, Plus, Users } from "lucide-react";
import { sw } from "@/i18n/sw";

const left = [
  { to: "/", label: sw.nav.home, icon: Home },
  { to: "/records", label: sw.nav.records, icon: List },
] as const;
const right = [
  { to: "/customers", label: sw.nav.customers, icon: Users },
  { to: "/reports", label: sw.nav.reports, icon: BarChart3 },
] as const;

function NavItem({ to, label, icon: Icon }: (typeof left)[number] | (typeof right)[number]) {
  return (
    <Link
      to={to}
      activeOptions={{ exact: to === "/", includeSearch: false }}
      activeProps={{ className: "text-primary", "aria-current": "page" }}
      inactiveProps={{ className: "text-muted-foreground" }}
      className="flex min-h-16 flex-col items-center justify-center gap-1 text-xs font-extrabold"
    >
      <Icon className="h-6 w-6" aria-hidden />
      {label}
    </Link>
  );
}

/** Bottom bar with the raised add button in the middle, as in the design references. */
export function BottomNav() {
  return (
    <nav
      aria-label={sw.appName}
      className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-sm"
    >
      <div className="mx-auto grid max-w-md grid-cols-5 items-end">
        {left.map((item) => (
          <NavItem key={item.to} {...item} />
        ))}
        <div className="flex justify-center">
          <Link
            to="/add"
            search={{}}
            aria-label={sw.nav.add}
            className="-mt-7 mb-2 grid h-16 w-16 place-items-center rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/40 ring-4 ring-background active:scale-95"
          >
            <Plus className="h-8 w-8" strokeWidth={3} aria-hidden />
          </Link>
        </div>
        {right.map((item) => (
          <NavItem key={item.to} {...item} />
        ))}
      </div>
    </nav>
  );
}
