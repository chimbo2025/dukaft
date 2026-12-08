import type { ComponentType, ReactNode } from "react";
import { useRouter } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { sw } from "@/i18n/sw";
import { cn } from "@/lib/utils";

export function Page({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("px-5 pb-6 pt-6", className)}>{children}</div>;
}

/**
 * Centred title between round buttons, as in the references' detail and
 * statistics screens. Screens without a back button keep the title centred.
 */
export function PageHeader({
  title,
  subtitle,
  back,
  action,
}: {
  title: string;
  subtitle?: string;
  back?: boolean;
  action?: ReactNode;
}) {
  const router = useRouter();
  return (
    <header className="grid grid-cols-[3rem_1fr_3rem] items-center gap-2">
      {back ? (
        <button
          type="button"
          aria-label={sw.common.back}
          onClick={() => router.history.back()}
          className="glass grid h-12 w-12 place-items-center rounded-full text-foreground active:scale-95"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
      ) : (
        <span aria-hidden />
      )}
      <div className="min-w-0 text-center">
        <h1 className="truncate text-xl font-extrabold leading-tight text-foreground">{title}</h1>
        {subtitle && <p className="mt-0.5 text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      {action ?? <span aria-hidden />}
    </header>
  );
}

/** Round glass button for a header action, e.g. edit. */
export const headerButtonClass =
  "glass grid h-12 w-12 place-items-center rounded-full text-foreground active:scale-95";

/** Rows on one light sheet, as in the banking app's list. */
export function Sheet({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("surface-light sheet rounded-[2rem] px-4 py-1", className)}>
      <div className="divide-y divide-border">{children}</div>
    </div>
  );
}

/** Small label and value side by side, three to a strip (the references' info strip). */
export function InfoStrip({ items }: { items: { label: string; value: ReactNode }[] }) {
  return (
    <div
      className="tint grid divide-x divide-border rounded-3xl py-3"
      style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
    >
      {items.map((item) => (
        <div key={item.label} className="min-w-0 px-2 text-center">
          <p className="truncate text-sm font-extrabold tabular-nums text-foreground">
            {item.value}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">{item.label}</p>
        </div>
      ))}
    </div>
  );
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("glass rounded-3xl p-4", className)}>{children}</div>;
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-3 mt-6 flex items-center justify-between gap-3">
      <h2 className="text-base font-extrabold text-foreground">{children}</h2>
      {action}
    </div>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return (
    <p className="glass rounded-3xl px-4 py-10 text-center text-sm font-bold text-muted-foreground">
      {children}
    </p>
  );
}

/** A labelled figure, e.g. in summary tiles, with an optional icon in a soft circle. */
export function Stat({
  label,
  value,
  tone = "default",
  icon: Icon,
  className,
}: {
  label: string;
  value: string;
  tone?: "default" | "sale" | "expense" | "deni";
  icon?: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  className?: string;
}) {
  const color = {
    default: "text-foreground",
    sale: "text-sale",
    expense: "text-expense",
    deni: "text-deni",
  }[tone];
  const circle = {
    default: "bg-accent text-primary",
    sale: "bg-sale-soft text-sale",
    expense: "bg-expense-soft text-expense",
    deni: "bg-deni-soft text-deni",
  }[tone];
  return (
    <div className={cn("glass rounded-3xl p-4", className)}>
      <p className="text-sm font-bold leading-tight text-muted-foreground">{label}</p>
      <div className="mt-2 flex items-center gap-2">
        {Icon && (
          <span className={cn("grid h-8 w-8 shrink-0 place-items-center rounded-full", circle)}>
            <Icon className="h-4 w-4" aria-hidden />
          </span>
        )}
        <p className={cn("min-w-0 text-lg font-extrabold tabular-nums tracking-tight", color)}>
          {value}
        </p>
      </div>
    </div>
  );
}

/** Initials in a circle, used instead of customer photos. */
export function Initials({ name, className }: { name: string; className?: string }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
  return (
    <span
      aria-hidden
      className={cn(
        "grid h-11 w-11 shrink-0 place-items-center rounded-full bg-accent text-sm font-extrabold text-accent-foreground",
        className,
      )}
    >
      {initials || "?"}
    </span>
  );
}
