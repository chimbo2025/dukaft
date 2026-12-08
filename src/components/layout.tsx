import type { ReactNode } from "react";
import { useRouter } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { sw } from "@/i18n/sw";
import { cn } from "@/lib/utils";

export function Page({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("px-5 pb-6 pt-6", className)}>{children}</div>;
}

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
    <header className="flex items-start gap-3">
      {back && (
        <button
          type="button"
          aria-label={sw.common.back}
          onClick={() => router.history.back()}
          className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-card text-foreground shadow-sm active:scale-95"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
      )}
      <div className="min-w-0 flex-1 pt-1">
        <h1 className="text-2xl font-extrabold leading-tight text-foreground">{title}</h1>
        {subtitle && <p className="text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      {action}
    </header>
  );
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("rounded-3xl bg-card p-4 shadow-sm", className)}>{children}</div>;
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-3 mt-6 flex items-center justify-between gap-3">
      <h2 className="text-lg font-extrabold text-foreground">{children}</h2>
      {action}
    </div>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-3xl bg-card px-4 py-10 text-center text-sm font-bold text-muted-foreground shadow-sm">
      {children}
    </p>
  );
}

/** A labelled figure, e.g. in summary tiles. */
export function Stat({
  label,
  value,
  tone = "default",
  className,
}: {
  label: string;
  value: string;
  tone?: "default" | "sale" | "expense" | "deni";
  className?: string;
}) {
  const color = {
    default: "text-foreground",
    sale: "text-sale",
    expense: "text-expense",
    deni: "text-deni",
  }[tone];
  return (
    <div className={cn("rounded-3xl bg-card p-4 shadow-sm", className)}>
      <p className="text-sm font-bold text-muted-foreground">{label}</p>
      <p className={cn("mt-1 text-xl font-extrabold tabular-nums", color)}>{value}</p>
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
