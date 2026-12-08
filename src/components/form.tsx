/**
 * Form building blocks. Large touch targets (at least 48 px) and large text,
 * per docs/08-design-standards.md.
 */
import { forwardRef, useId, type ComponentProps, type ReactNode } from "react";
import { ChevronsRight } from "lucide-react";
import { cn } from "@/lib/utils";

/** Pill-shaped field, as in the references' search bar. */
export const inputClass =
  "glass h-14 w-full rounded-full px-5 text-base font-bold text-foreground outline-none placeholder:font-normal placeholder:text-muted-foreground/80 focus:border-primary focus:ring-2 focus:ring-primary/25";

export function Field({
  label,
  hint,
  error,
  children,
  className,
}: {
  label: string;
  hint?: string | undefined;
  error?: string | undefined;
  children: (id: string, describedBy: string | undefined) => ReactNode;
  className?: string;
}) {
  const id = useId();
  const noteId = `${id}-note`;
  const note = error ?? hint;
  return (
    <div className={cn("mt-4", className)}>
      <label htmlFor={id} className="block px-1 text-sm font-bold text-muted-foreground">
        {label}
      </label>
      <div className="mt-1">{children(id, note ? noteId : undefined)}</div>
      {note && (
        <p
          id={noteId}
          className={cn(
            "mt-1.5 px-1 text-sm",
            error ? "font-bold text-expense" : "text-muted-foreground",
          )}
        >
          {note}
        </p>
      )}
    </div>
  );
}

export const TextInput = forwardRef<HTMLInputElement, ComponentProps<"input">>(function TextInput(
  { className, ...props },
  ref,
) {
  return <input ref={ref} className={cn(inputClass, className)} {...props} />;
});

/** Shows thousands separators while typing; `value` holds digits only. */
export function MoneyInput({
  value,
  onChange,
  className,
  ...props
}: Omit<ComponentProps<"input">, "value" | "onChange"> & {
  value: string;
  onChange: (digits: string) => void;
}) {
  const shown = value ? Number(value).toLocaleString("en-US") : "";
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-5 top-1/2 -translate-y-1/2 text-base font-bold text-muted-foreground">
        TSh
      </span>
      <input
        inputMode="numeric"
        autoComplete="off"
        value={shown}
        onChange={(e) =>
          onChange(
            e.target.value
              .replace(/\D/g, "")
              .replace(/^0+(?=\d)/, "")
              .slice(0, 10),
          )
        }
        className={cn(inputClass, "pl-[4.25rem] text-xl tabular-nums", className)}
        {...props}
      />
    </div>
  );
}

/** Options in a grey track; the chosen one is a raised pill (the references' tab toggle). */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
  columns,
}: {
  options: readonly { value: T; label: string; activeClass?: string }[];
  value: T;
  onChange: (value: T) => void;
  label: string;
  columns?: number;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="grid gap-1 rounded-[1.75rem] bg-muted p-1.5"
      style={{ gridTemplateColumns: `repeat(${columns ?? options.length}, minmax(0, 1fr))` }}
    >
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={cn(
              "min-h-12 rounded-full px-2 py-2 text-sm font-extrabold transition-colors",
              active
                ? (o.activeClass ??
                    "bg-card text-foreground shadow-[var(--shadow-soft)] dark:bg-accent dark:text-accent-foreground")
                : "text-muted-foreground",
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function Chips<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  label: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          onClick={() => onChange(o.value)}
          className={cn(
            "min-h-12 shrink-0 rounded-full px-5 text-sm font-bold transition-colors",
            o.value === value
              ? "bg-primary text-primary-foreground shadow-[var(--shadow-glow)]"
              : "bg-secondary text-secondary-foreground",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/**
 * Main action: a gradient bar with the label in a white pill and arrows,
 * like the references' "Apply Now".
 */
export function PrimaryButton({ className, children, ...props }: ComponentProps<"button">) {
  return (
    <button
      className={cn(
        "brand flex min-h-16 w-full items-center justify-between gap-3 rounded-full p-1.5 pr-6 active:scale-[0.99] disabled:opacity-60",
        className,
      )}
      {...props}
    >
      <span className="flex min-h-[3.25rem] items-center rounded-full bg-white/95 px-7 text-base font-extrabold text-hero shadow-sm">
        {children}
      </span>
      <ChevronsRight className="h-6 w-6 shrink-0 opacity-90" aria-hidden />
    </button>
  );
}

export function SecondaryButton({ className, ...props }: ComponentProps<"button">) {
  return (
    <button
      className={cn(
        "glass min-h-14 w-full rounded-full px-5 py-3 text-base font-extrabold text-foreground active:scale-[0.99] disabled:opacity-60",
        className,
      )}
      {...props}
    />
  );
}

export function ErrorList({ errors }: { errors: string[] }) {
  if (!errors.length) return null;
  return (
    <div
      role="alert"
      className="mt-4 rounded-3xl bg-expense-soft p-4 text-sm font-bold text-expense"
    >
      {errors.map((e) => (
        <p key={e}>{e}</p>
      ))}
    </div>
  );
}
