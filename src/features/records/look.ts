/** Icon and colours per record, shared by record rows and the record page. */
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  BookOpen,
  ClipboardList,
  House,
  Lock,
  Receipt,
  ShoppingBag,
  Truck,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import type { LedgerRecord } from "@/domain/records";

export const recordIcon: Record<LedgerRecord["type"], LucideIcon> = {
  sale: ShoppingBag,
  repayment: Wallet,
  openingDebt: BookOpen,
  expense: Receipt,
  withdrawal: House,
  transfer: ArrowLeftRight,
  dayClosing: Lock,
  stockCount: ClipboardList,
  supplierPayment: Truck,
};

export const toneLook = {
  sale: { amount: "text-sale", circle: "bg-sale-soft text-sale", arrow: ArrowDownLeft },
  expense: { amount: "text-expense", circle: "bg-expense-soft text-expense", arrow: ArrowUpRight },
  deni: { amount: "text-deni", circle: "bg-deni-soft text-deni", arrow: null },
  neutral: { amount: "text-foreground", circle: "bg-accent text-primary", arrow: null },
} as const;
