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
      className="group flex min-h-16 min-w-0 flex-col items-center justify-center gap-0.5 text-[11px] font-bold tracking-tight"
    >
      <Icon className="h-[22px] w-[22px]" aria-hidden />
      {label}
      {/* Small dot under the current screen, as in the banking reference. */}
      <span
        aria-hidden
        className="h-1 w-1 rounded-full bg-current opacity-0 group-aria-[current=page]:opacity-100"
      />
    </Link>
  );
}

/**
 * Floating glass bar with the add button raised in the middle, as in the
 * Job Finder references. The blur is light, for low-cost phones.
 */
export function BottomNav() {
  return (
    <nav
      aria-label={sw.appName}
      className="fixed inset-x-0 bottom-0 z-20 px-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]"
    >
      <div className="glass mx-auto grid max-w-md grid-cols-5 items-end rounded-[1.75rem] px-1 backdrop-blur-md">
        {left.map((item) => (
          <NavItem key={item.to} {...item} />
        ))}
        <div className="flex justify-center">
          <Link
            to="/add"
            search={{}}
            aria-label={sw.nav.add}
            className="-mt-9 mb-3 grid h-[4.5rem] w-[4.5rem] place-items-center active:scale-95"
          >
            <span className="brand grid h-14 w-14 rotate-45 place-items-center rounded-[1.15rem] ring-[6px] ring-background/80">
              <Plus className="h-7 w-7 -rotate-45" strokeWidth={2.5} aria-hidden />
            </span>
          </Link>
        </div>
        {right.map((item) => (
          <NavItem key={item.to} {...item} />
        ))}
      </div>
    </nav>
  );
}
