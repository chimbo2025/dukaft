import { Link } from "@tanstack/react-router";
import { BarChart3, Home, List, Plus, Users } from "lucide-react";
import { sw } from "@/i18n/sw";
import { cn } from "@/lib/utils";

const left = [
  { to: "/", label: sw.nav.home, icon: Home },
  { to: "/records", label: sw.nav.records, icon: List },
] as const;
const right = [
  { to: "/customers", label: sw.nav.customers, icon: Users },
  { to: "/reports", label: sw.nav.reports, icon: BarChart3 },
] as const;

type Item = (typeof left)[number] | (typeof right)[number];

function NavItem({ to, label, icon: Icon, bank }: Item & { bank: boolean }) {
  return (
    <Link
      to={to}
      activeOptions={{ exact: to === "/", includeSearch: false }}
      activeProps={{
        className: bank ? "font-bold text-white" : "font-bold text-primary",
        "aria-current": "page",
      }}
      inactiveProps={{ className: bank ? "text-[#b9c9df]" : "text-muted-foreground" }}
      className={cn(
        "flex min-h-12 min-w-12 flex-col items-center justify-center gap-[3px]",
        bank ? "text-[13px]" : "text-[11px]",
      )}
    >
      {/* The wallet bar shows words only, as in the prototype. */}
      {!bank && <Icon className="h-[18px] w-[18px]" aria-hidden />}
      {label}
    </Link>
  );
}

/**
 * Floating bar with the add button raised as a turned square in the middle
 * (.nav and .fab). On the navy screens it is dark glass (.bank .nav).
 */
export function BottomNav({ bank = false }: { bank?: boolean }) {
  return (
    <nav
      aria-label={sw.appName}
      className="fixed inset-x-0 bottom-0 z-20 px-2.5 pb-[max(18px,env(safe-area-inset-bottom))]"
    >
      <div
        className={cn(
          "mx-auto flex h-[72px] max-w-md items-center justify-around rounded-[28px]",
          bank
            ? "border border-white/10 bg-[rgb(10_20_36/0.82)] backdrop-blur-md"
            : "bg-card shadow-[var(--nav-shadow)]",
        )}
      >
        {left.map((item) => (
          <NavItem key={item.to} {...item} bank={bank} />
        ))}
        <Link
          to="/add"
          search={{}}
          aria-label={sw.nav.add}
          className="brand grid h-[62px] w-[62px] -translate-y-3.5 rotate-45 place-items-center rounded-[22px] active:scale-95"
        >
          <Plus className="h-6 w-6 -rotate-45" strokeWidth={2.2} aria-hidden />
        </Link>
        {right.map((item) => (
          <NavItem key={item.to} {...item} bank={bank} />
        ))}
      </div>
    </nav>
  );
}
