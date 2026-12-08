/**
 * Form building blocks. Large touch targets (at least 48 px) and large text,
 * per docs/08-design-standards.md.
 */
import { forwardRef, useId, type ComponentProps, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Field like the prototype's search bar (.search): white, rounded, soft shadow. */
export const inputClass =
  "float h-[52px] w-full rounded-2xl border border-border px-4 text-base font-semibold text-foreground outline-none placeholder:font-normal placeholder:text-muted-foreground focus:border-ring focus:ring-2 focus:ring-ring/25";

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
      <label htmlFor={id} className="block px-1 text-[13px] text-muted-foreground">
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
      <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-base font-semibold text-muted-foreground">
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
        className={cn(inputClass, "pl-16 text-lg font-bold tabular-nums", className)}
        {...props}
      />
    </div>
  );
}

/** Options in a soft track; the chosen one is a raised white tab (.tabs). */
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
      className="grid gap-1 rounded-[18px] bg-muted p-1"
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
              "min-h-11 rounded-[14px] px-2 py-2 text-[13.5px] font-medium transition-colors",
              active
                ? (o.activeClass ??
                    "bg-card font-semibold text-foreground shadow-[var(--shadow-soft)]")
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
      className="no-scrollbar -mx-[18px] flex gap-2 overflow-x-auto px-[18px] pb-1"
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          onClick={() => onChange(o.value)}
          className={cn(
            "min-h-10 shrink-0 whitespace-nowrap rounded-full px-4 text-[13.5px] font-medium transition-colors",
            o.value === value
              ? "bg-primary text-primary-foreground shadow-[0_6px_16px_rgb(58_167_224/0.3)]"
              : "bg-muted text-foreground",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/**
 * Main action, the prototype's "Apply Now" slide: a blue bar with the label
 * in a white pill and arrows running to the right (.slide).
 */
export function PrimaryButton({ className, children, ...props }: ComponentProps<"button">) {
  return (
    <button
      className={cn(
        "slide flex h-[58px] w-full items-center gap-3 rounded-full p-[5px] pr-4 active:scale-[0.99] disabled:opacity-60",
        className,
      )}
      {...props}
    >
      <span className="flex h-12 items-center rounded-full bg-white px-[30px] text-sm font-bold text-[#16212c]">
        {children}
      </span>
      <span aria-hidden className="ml-auto font-bold tracking-[2px] text-white/75">
        ›››››
      </span>
    </button>
  );
}

/** Grey full-width button (.btn.ghost). */
export function SecondaryButton({ className, ...props }: ComponentProps<"button">) {
  return (
    <button
      className={cn(
        "min-h-[52px] w-full rounded-[18px] bg-muted px-5 py-3 text-[15px] font-bold text-foreground active:scale-[0.99] disabled:opacity-60",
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
      className="mt-4 rounded-[18px] bg-expense-soft p-4 text-sm font-semibold text-expense"
    >
      {errors.map((e) => (
        <p key={e}>{e}</p>
      ))}
    </div>
  );
}
