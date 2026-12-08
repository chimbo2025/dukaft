import type { ComponentType, ReactNode } from "react";
import { useRouter } from "@tanstack/react-router";
import { BadgeCheck, ChevronLeft } from "lucide-react";
import { sw } from "@/i18n/sw";
import { cn } from "@/lib/utils";

/*
 * Page pieces copied from "Mobile App Prototype.html". Class names in the
 * comments (.bar, .hd, .card …) are the prototype's, so the two can be
 * compared side by side.
 */

export function Page({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("px-[18px] pb-6 pt-3", className)}>{children}</div>;
}

/** Round button with a soft shadow (.bc). On the navy screens it is an outlined circle. */
export const headerButtonClass =
  "float relative grid h-12 w-12 shrink-0 place-items-center rounded-full text-foreground active:scale-95 [.bank_&]:border [.bank_&]:border-white/30 [.bank_&]:bg-transparent [.bank_&]:shadow-none";

/** Back button, centred title and an optional action on the right (.bar). */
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
    <header className="mb-2 grid min-h-12 grid-cols-[3rem_1fr_3rem] items-center gap-2">
      {back ? (
        <button
          type="button"
          aria-label={sw.common.back}
          onClick={() => router.history.back()}
          className={headerButtonClass}
        >
          <ChevronLeft className="h-5 w-5" aria-hidden />
        </button>
      ) : (
        <span aria-hidden />
      )}
      <div className="min-w-0 text-center">
        <h1 className="truncate text-lg font-bold leading-tight text-foreground">{title}</h1>
        {subtitle && <p className="mt-0.5 text-[13px] text-muted-foreground">{subtitle}</p>}
      </div>
      {action ?? <span aria-hidden />}
    </header>
  );
}

/** Rows in one bordered card (.card with .row inside). */
export function Sheet({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("sheet rounded-[22px] px-4 py-1", className)}>
      <div className="divide-y divide-border">{children}</div>
    </div>
  );
}

/** The navy screens' light sheet (.bs): rows of people and amounts. */
export function BankSheet({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("bank-sheet -mx-2 mt-4 rounded-[30px] p-4", className)}>{children}</div>
  );
}

/** Three small figures in a soft strip (.facts). */
export function InfoStrip({ items }: { items: { label: string; value: ReactNode }[] }) {
  return (
    <div
      className="grid rounded-[18px] bg-muted px-1.5 py-3.5 text-center"
      style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
    >
      {items.map((item) => (
        <div key={item.label} className="min-w-0 px-1">
          <p className="truncate text-[13px] font-bold tabular-nums text-foreground">
            {item.value}
          </p>
          <p className="text-[11.5px] text-muted-foreground">{item.label}</p>
        </div>
      ))}
    </div>
  );
}

/** White card with a hairline border (.jc). */
export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("sheet rounded-3xl p-4", className)}>{children}</div>;
}

/** Section heading with an optional "See all ›" link on the right (.hd). */
export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-3 mt-5 flex items-center justify-between gap-3">
      <h2 className="text-base font-bold text-foreground">{children}</h2>
      {action}
    </div>
  );
}

/** Link style for a section's "See all ›". */
export const seeAllClass =
  "flex min-h-11 items-center gap-0.5 text-[13px] font-semibold text-primary";

/** Centred note when a list is empty (.empty). */
export function EmptyState({ children, title }: { children: ReactNode; title?: string }) {
  return (
    <div className="px-2.5 py-10 text-center text-sm text-muted-foreground">
      {title && <p className="mb-1 text-base font-bold text-foreground">{title}</p>}
      {children}
    </div>
  );
}

const toneText = {
  default: "text-foreground",
  sale: "text-sale",
  expense: "text-expense",
  deni: "text-deni",
} as const;

type IconType = ComponentType<{ className?: string; "aria-hidden"?: boolean }>;

/** Square icon in a soft tile (.ico). */
export function IconTile({
  icon: Icon,
  tone = "default",
  className,
}: {
  icon: IconType;
  tone?: keyof typeof toneText;
  className?: string;
}) {
  const look = {
    default: "bg-accent text-primary",
    sale: "bg-sale-soft text-sale",
    expense: "bg-expense-soft text-expense",
    deni: "bg-deni-soft text-deni",
  }[tone];
  return (
    <span
      className={cn(
        "grid h-[42px] w-[42px] shrink-0 place-items-center rounded-[14px]",
        look,
        className,
      )}
    >
      <Icon className="h-[18px] w-[18px]" aria-hidden />
    </span>
  );
}

/** A labelled figure in a bordered tile (.stats); glass on the navy screens (.sum). */
export function Stat({
  label,
  value,
  tone = "default",
  icon,
  className,
}: {
  label: string;
  value: string;
  tone?: keyof typeof toneText;
  icon?: IconType;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "sheet flex items-center gap-3 rounded-[18px] p-3 [.bank_&]:bank-glass",
        className,
      )}
    >
      {icon && <IconTile icon={icon} tone={tone} />}
      <div className="min-w-0">
        <p className="truncate text-xs text-muted-foreground">{label}</p>
        <p className={cn("truncate text-base font-bold tabular-nums", toneText[tone])}>{value}</p>
      </div>
    </div>
  );
}

/** The prototype's avatar colours. */
const AVATAR_COLOURS = [
  "#f6a35c,#c5653a",
  "#7aa7e0,#3c64a8",
  "#7fcf95,#2f8a4c",
  "#e7a0c4,#a44d7c",
  "#b8a2f0,#6a4fc2",
  "#f2c86a,#b8861d",
  "#79d0d0,#2a8b8b",
];

function hash(text: string): number {
  let h = 0;
  for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return Math.abs(h);
}

/** Initials on a coloured gradient circle (.av), used instead of photos. */
export function Initials({
  name,
  className,
  colours,
}: {
  name: string;
  className?: string;
  /** Two colours for the gradient; picked from the name when left out. */
  colours?: string;
}) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
  return (
    <span
      aria-hidden
      style={{
        backgroundImage: `linear-gradient(135deg,${colours ?? AVATAR_COLOURS[hash(name) % AVATAR_COLOURS.length]})`,
      }}
      className={cn(
        "grid h-[42px] w-[42px] shrink-0 place-items-center rounded-full text-sm font-bold text-white",
        className,
      )}
    >
      {initials || "?"}
    </span>
  );
}

/** Overlapping small avatars with a "+n" end (.stk). */
export function AvatarStack({ names, more }: { names: string[]; more?: number }) {
  return (
    <div className="flex pr-[9px]">
      {names.slice(0, 3).map((n) => (
        <Initials key={n} name={n} className="-mr-[9px] h-7 w-7 border-2 border-card text-[10px]" />
      ))}
      {!!more && (
        <span className="-mr-[9px] grid h-7 min-w-7 place-items-center rounded-full border-2 border-card bg-muted px-1 text-[10px] font-bold text-foreground">
          +{more}
        </span>
      )}
    </div>
  );
}

/** Small grey pill (.pill). */
export function Pill({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "whitespace-nowrap rounded-full bg-muted px-3 py-1.5 text-xs font-medium text-foreground",
        className,
      )}
    >
      {children}
    </span>
  );
}

/** Detail screen top: back, a title with a tick, and an action (.dh). */
export function DetailHeader({ title, action }: { title: string; action?: ReactNode }) {
  const router = useRouter();
  return (
    <header className="flex items-center justify-between gap-2 px-[18px] pt-3">
      <button
        type="button"
        aria-label={sw.common.back}
        onClick={() => router.history.back()}
        className={headerButtonClass}
      >
        <ChevronLeft className="h-5 w-5" aria-hidden />
      </button>
      <h1 className="flex min-w-0 items-center gap-1.5 text-[17px] font-bold text-foreground">
        <span className="truncate">{title}</span>
        <BadgeCheck className="h-[17px] w-[17px] shrink-0 fill-[#2f8ff0] text-white" aria-hidden />
      </h1>
      {action ?? <span aria-hidden className="w-12" />}
    </header>
  );
}

/**
 * White sheet rising from the bottom with rounded top corners and a big
 * round icon overlapping its edge (.dsheet and .big).
 */
export function DetailSheet({ badge, children }: { badge: ReactNode; children: ReactNode }) {
  return (
    <section className="relative mt-10 min-h-[calc(100vh-90px)] rounded-t-[34px] bg-card px-[18px] pb-6 pt-[46px] text-foreground">
      <div className="absolute -top-8 left-1/2 grid h-[68px] w-[68px] -translate-x-1/2 place-items-center rounded-full border border-border bg-card text-3xl shadow-[0_8px_20px_rgb(30_50_80/0.14)]">
        {badge}
      </div>
      {children}
    </section>
  );
}

/** Two bordered boxes side by side (.box2). */
export function BoxPair({ children }: { children: ReactNode }) {
  return <div className="mt-3 grid grid-cols-2 gap-2.5">{children}</div>;
}

export const boxClass =
  "block rounded-[18px] border border-border p-3.5 text-[13px] text-muted-foreground [&_b]:mt-0.5 [&_b]:block [&_b]:text-[14.5px] [&_b]:font-bold [&_b]:text-foreground";

/** Sticky slide button at the bottom of a detail sheet (.slide). */
export const slideBarClass =
  "slide sticky bottom-[18px] z-10 mx-3.5 mt-6 flex h-[58px] items-center rounded-full p-[5px] pr-4";
export const slidePillClass =
  "flex h-12 items-center rounded-full bg-white px-[30px] text-sm font-bold text-[#16212c]";
