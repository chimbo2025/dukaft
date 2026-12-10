/**
 * Building blocks of the web screens. They use the same colours, font and
 * surfaces as the phone (docs/08-design-standards.md), laid out for wider
 * screens.
 */
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { useQuery } from "@tanstack/react-query";
import { X } from "lucide-react";
import type { ReactNode } from "react";
import { formatTsh } from "@/domain/money";
import { sw } from "@/i18n/sw";
import { cn } from "@/lib/utils";
import {
  query,
  request,
  type ApiCustomer,
  type ApiProduct,
  type ApiSupplier,
  type Feature,
  type WebShop,
} from "./api";

/** Page title row: title and subtitle on the left, actions on the right. */
export function WebHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold leading-tight text-foreground">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

/** White panel with a soft shadow. */
export function Panel({
  title,
  action,
  children,
  className,
}: {
  title?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("sheet rounded-[22px] p-4 sm:p-5", className)}>
      {(title || action) && (
        <div className="mb-3 flex items-center justify-between gap-3">
          {title && <h2 className="text-base font-bold text-foreground">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function StatCard({
  label,
  value,
  hint,
  tone,
}: {
  label: string;
  value: number;
  hint?: string;
  tone?: "sale" | "expense" | "deni";
}) {
  return (
    <div className="sheet min-w-0 rounded-[20px] p-4">
      <p className="truncate text-[13px] text-muted-foreground">{label}</p>
      <p
        className={cn(
          "mt-1 truncate text-xl font-bold tabular-nums text-foreground",
          tone === "sale" && "text-sale",
          tone === "expense" && "text-expense",
          tone === "deni" && "text-deni",
        )}
      >
        {formatTsh(value)}
      </p>
      {hint && <p className="mt-0.5 truncate text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

/** Small button: `primary` filled blue, otherwise grey. */
export function WebButton({
  variant = "secondary",
  className,
  ...props
}: React.ComponentProps<"button"> & { variant?: "primary" | "secondary" | "danger" }) {
  return (
    <button
      type="button"
      className={cn(
        "inline-flex min-h-11 items-center justify-center gap-2 rounded-[14px] px-4 text-sm font-bold transition-colors active:scale-[0.98] disabled:opacity-60",
        variant === "primary" && "bg-primary text-primary-foreground hover:bg-primary/90",
        variant === "secondary" && "bg-muted text-foreground hover:bg-muted/70",
        variant === "danger" && "bg-expense-soft text-expense hover:bg-expense-soft/70",
        className,
      )}
      {...props}
    />
  );
}

export const selectClass =
  "float h-11 rounded-[14px] border border-border bg-card px-3 text-sm font-semibold text-foreground outline-none focus:border-ring focus:ring-2 focus:ring-ring/25";

export const tableClass = "w-full border-collapse text-left text-sm";
export const thClass =
  "border-b border-border px-3 py-2.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground";
export const tdClass = "border-b border-border px-3 py-3 align-middle text-foreground";

/**
 * A dialog: a bottom sheet on narrow screens, a centred card on wide ones.
 * Closes with Esc, the close button or a click outside.
 */
export function WebDialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  wide,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string | undefined;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-[rgb(10_15_25/0.45)] data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <DialogPrimitive.Content
          className={cn(
            "fixed inset-x-0 bottom-0 z-50 mx-auto max-h-[92vh] w-full overflow-y-auto rounded-t-[28px] bg-card p-5 text-foreground shadow-xl outline-none data-[state=open]:animate-in data-[state=open]:slide-in-from-bottom",
            "sm:bottom-auto sm:top-1/2 sm:-translate-y-1/2 sm:rounded-[28px] sm:p-6",
            wide ? "sm:max-w-2xl" : "sm:max-w-lg",
          )}
        >
          <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-muted sm:hidden" aria-hidden />
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <DialogPrimitive.Title className="text-lg font-bold">{title}</DialogPrimitive.Title>
              {description ? (
                <DialogPrimitive.Description className="mt-1 text-sm text-muted-foreground">
                  {description}
                </DialogPrimitive.Description>
              ) : (
                <DialogPrimitive.Description className="sr-only">
                  {title}
                </DialogPrimitive.Description>
              )}
            </div>
            <DialogPrimitive.Close
              aria-label={sw.common.close}
              className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-muted text-foreground"
            >
              <X className="h-4 w-4" aria-hidden />
            </DialogPrimitive.Close>
          </div>
          <div className="mt-2">{children}</div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

export function Loading() {
  return (
    <p className="py-10 text-center text-sm text-muted-foreground" aria-busy="true">
      {sw.common.loading}
    </p>
  );
}

/** Shown in place of a screen the shop's package does not include. */
export function NotIncluded({ feature }: { feature: Feature }) {
  return (
    <p
      role="status"
      className="rounded-[18px] bg-deni-soft p-4 text-sm font-semibold text-deni"
      data-testid="not-included"
    >
      {sw.package.missing(sw.package.features[feature] ?? feature)}
    </p>
  );
}

export function ErrorBox({ messages }: { messages: string[] }) {
  if (!messages.length) return null;
  return (
    <div
      role="alert"
      className="mt-4 rounded-[18px] bg-expense-soft p-4 text-sm font-semibold text-expense"
    >
      {messages.map((m) => (
        <p key={m}>{m}</p>
      ))}
    </div>
  );
}

/** The shop's customers with balances; shared by lists and forms. */
export function useCustomers(shop: WebShop) {
  return useQuery({
    queryKey: ["web", shop.id, "customers"],
    queryFn: () =>
      request<{ customers: ApiCustomer[]; totalOwed: number }>(`shops/${shop.id}/customers`),
  });
}

/** All the shop's products, hidden ones too. */
export function useProducts(shop: WebShop) {
  return useQuery({
    queryKey: ["web", shop.id, "products"],
    queryFn: () => request<{ products: ApiProduct[] }>(`shops/${shop.id}/products?archived=1`),
  });
}

/** The shop's suppliers and what is owed to each; owners and managers only. */
export function useSuppliers(shop: WebShop, enabled = true) {
  return useQuery({
    queryKey: ["web", shop.id, "suppliers"],
    queryFn: () =>
      request<{ suppliers: ApiSupplier[]; totalOwed: number }>(`shops/${shop.id}/suppliers`),
    enabled,
  });
}

/** Keys of everything that changes when a record is added, voided or corrected. */
export function recordKeys(shopId: string) {
  return [
    ["web", shopId, "records"],
    ["web", shopId, "customers"],
    ["web", shopId, "suppliers"],
    ["web", shopId, "summary"],
    ["web", shopId, "cash"],
    ["web", shopId, "statement"],
  ];
}

/** Frame of the login and sign-up pages. */
export function AuthFrame({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="mx-auto grid min-h-screen max-w-md content-center px-5 py-10">
      <p className="text-sm font-bold text-primary">{sw.web.title}</p>
      <h1 className="mt-1 text-2xl font-bold text-foreground">{title}</h1>
      <p className="mt-1 text-sm text-muted-foreground">{sw.web.tagline}</p>
      {children}
    </main>
  );
}

export { query };
