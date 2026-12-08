/**
 * Form building blocks. Large touch targets (at least 48 px) and large text,
 * per docs/08-design-standards.md.
 */
import { forwardRef, useId, type ComponentProps, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export const inputClass =
  "h-14 w-full rounded-2xl border border-border bg-card px-4 text-lg font-bold text-foreground outline-none placeholder:font-semibold placeholder:text-muted-foreground/70 focus:border-primary focus:ring-2 focus:ring-primary/25";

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
      <label htmlFor={id} className="block text-sm font-bold text-muted-foreground">
        {label}
      </label>
      <div className="mt-1">{children(id, note ? noteId : undefined)}</div>
      {note && (
        <p
          id={noteId}
          className={cn(
            "mt-1.5 text-sm",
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
      <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-base font-bold text-muted-foreground">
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
        className={cn(inputClass, "pl-14 text-xl tabular-nums", className)}
        {...props}
      />
    </div>
  );
}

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
      className="grid gap-2"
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
              "min-h-12 rounded-2xl px-2 py-3 text-base font-extrabold transition-colors",
              active
                ? (o.activeClass ?? "bg-primary text-primary-foreground shadow-sm")
                : "bg-card text-muted-foreground shadow-sm",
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
            "min-h-12 shrink-0 rounded-full px-5 text-sm font-extrabold",
            o.value === value
              ? "bg-primary text-primary-foreground"
              : "bg-card text-muted-foreground shadow-sm",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function PrimaryButton({ className, ...props }: ComponentProps<"button">) {
  return (
    <button
      className={cn(
        "min-h-14 w-full rounded-2xl bg-primary px-4 py-4 text-lg font-extrabold text-primary-foreground shadow-sm active:scale-[0.99] disabled:opacity-60",
        className,
      )}
      {...props}
    />
  );
}

export function SecondaryButton({ className, ...props }: ComponentProps<"button">) {
  return (
    <button
      className={cn(
        "min-h-12 w-full rounded-2xl bg-card px-4 py-3 text-base font-extrabold text-foreground shadow-sm active:scale-[0.99] disabled:opacity-60",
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
      className="mt-4 rounded-2xl bg-expense-soft p-4 text-sm font-bold text-expense"
    >
      {errors.map((e) => (
        <p key={e}>{e}</p>
      ))}
    </div>
  );
}
