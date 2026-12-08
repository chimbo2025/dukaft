import { Link } from "@tanstack/react-router";
import { Home, List, Plus, BarChart3 } from "lucide-react";

const items = [
  { to: "/", label: "Home", icon: Home },
  { to: "/records", label: "Records", icon: List },
  { to: "/reports", label: "Reports", icon: BarChart3 },
] as const;

export function BottomNav() {
  return (
    <>
      <Link
        to="/add"
        aria-label="Add entry"
        className="fixed bottom-20 left-1/2 z-20 grid h-16 w-16 -translate-x-1/2 place-items-center rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/40 active:scale-95"
      >
        <Plus className="h-8 w-8" strokeWidth={3} />
      </Link>

      <nav className="fixed inset-x-0 bottom-0 z-10 border-t border-border bg-card">
        <div className="mx-auto grid max-w-md grid-cols-3">
          {items.map(({ to, label, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              activeOptions={{ exact: to === "/" }}
              activeProps={{ className: "text-primary" }}
              inactiveProps={{ className: "text-muted-foreground" }}
              className="flex flex-col items-center gap-1 py-3 text-xs font-bold"
            >
              <Icon className="h-6 w-6" />
              {label}
            </Link>
          ))}
        </div>
      </nav>
    </>
  );
}
