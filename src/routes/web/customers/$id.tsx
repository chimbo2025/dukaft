import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, Navigate, createFileRoute } from "@tanstack/react-router";
import { ChevronLeft, Printer } from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Field, PrimaryButton, TextInput } from "@/components/form";
import { formatTsh } from "@/domain/money";
import { describeRecord } from "@/features/records/describe";
import { formatDate, formatTime, sw } from "@/i18n/sw";
import { cn } from "@/lib/utils";
import { can, has, messagesOf, request, type ApiCustomer, type Statement } from "@/web/api";
import { useShop } from "@/web/session";
import {
  ErrorBox,
  Loading,
  NotIncluded,
  WebButton,
  WebDialog,
  WebHeader,
  tableClass,
  tdClass,
  thClass,
} from "@/web/ui";

export const Route = createFileRoute("/web/customers/$id")({
  head: () => ({ meta: [{ title: `${sw.web.statement} — ${sw.web.title}` }] }),
  component: StatementPage,
});

function StatementPage() {
  const shop = useShop();
  const { id } = Route.useParams();
  const [editing, setEditing] = useState(false);
  const statement = useQuery({
    queryKey: ["web", shop.id, "statement", id],
    queryFn: () => request<Statement>(`shops/${shop.id}/customers/${id}/statement`),
    enabled: can.readAll(shop.role) && has(shop, "statements"),
  });
  const customers = useMemo(
    () => new Map(statement.data ? [[statement.data.customer.id, statement.data.customer]] : []),
    [statement.data],
  );

  if (!can.readAll(shop.role)) return <Navigate to="/web/customers" replace />;
  if (!has(shop, "statements")) return <NotIncluded feature="statements" />;
  if (statement.isPending) return <Loading />;
  if (statement.isError) return <ErrorBox messages={messagesOf(statement.error)} />;

  const { customer, lines, printedAt } = statement.data;
  return (
    <>
      <Link
        to="/web/customers"
        className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-muted-foreground hover:text-foreground print:hidden"
      >
        <ChevronLeft className="h-4 w-4" aria-hidden />
        {sw.web.menu.customers}
      </Link>
      <WebHeader
        title={customer.name}
        subtitle={
          <>
            {sw.web.statement} · {shop.name}
            {customer.phone ? ` · ${customer.phone}` : ""}
          </>
        }
        actions={
          <div className="flex gap-2 print:hidden">
            {can.correct(shop.role) && shop.isActive && has(shop, "web_records") && (
              <WebButton onClick={() => setEditing(true)}>{sw.customers.edit}</WebButton>
            )}
            <WebButton variant="primary" onClick={() => window.print()}>
              <Printer className="h-4 w-4" aria-hidden />
              {sw.web.print}
            </WebButton>
          </div>
        }
      />

      <div className="sheet mb-4 rounded-[22px] p-4">
        <p className="text-sm text-muted-foreground">{sw.customers.balance}</p>
        <p
          className={cn(
            "text-2xl font-bold tabular-nums",
            customer.balance > 0 ? "text-deni" : "text-foreground",
          )}
        >
          {customer.balance > 0 ? formatTsh(customer.balance) : sw.customers.clear}
        </p>
      </div>

      {lines.length === 0 ? (
        <p className="sheet rounded-[22px] px-4 py-10 text-center text-sm text-muted-foreground">
          {sw.web.noLines}
        </p>
      ) : (
        <div className="sheet overflow-x-auto rounded-[22px]">
          <table className={tableClass}>
            <thead>
              <tr>
                <th className={thClass}>{sw.common.date}</th>
                <th className={thClass}>{sw.common.description}</th>
                <th className={cn(thClass, "text-right")}>{sw.web.change}</th>
                <th className={cn(thClass, "text-right")}>{sw.web.balanceAfter}</th>
              </tr>
            </thead>
            <tbody>
              {lines.map(({ record, change, balance }) => {
                const v = describeRecord(record, customers);
                const voided = record.voidedAt !== undefined;
                return (
                  <tr key={record.id} className={cn(voided && "text-muted-foreground")}>
                    <td className={cn(tdClass, "whitespace-nowrap")}>
                      {formatDate(record.businessDate)}
                    </td>
                    <td className={tdClass}>
                      <span className={cn("font-semibold", voided && "line-through")}>
                        {v.label}
                        {record.type === "sale"
                          ? ` · ${record.description} (${formatTsh(record.total)})`
                          : ""}
                      </span>
                      {voided && (
                        <span className="ml-2 text-xs font-bold text-expense">
                          {sw.records.voided}
                        </span>
                      )}
                    </td>
                    <td
                      className={cn(
                        tdClass,
                        "whitespace-nowrap text-right font-bold tabular-nums",
                        change > 0 && "text-deni",
                        change < 0 && "text-sale",
                      )}
                    >
                      {change === 0
                        ? "—"
                        : `${change > 0 ? "+" : "−"}${formatTsh(Math.abs(change))}`}
                    </td>
                    <td
                      className={cn(tdClass, "whitespace-nowrap text-right font-bold tabular-nums")}
                    >
                      {formatTsh(balance)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <p className="mt-4 text-xs text-muted-foreground">
        {sw.web.printedAt(`${formatDate(printedAt.slice(0, 10))} ${formatTime(printedAt)}`)}
      </p>

      <WebDialog open={editing} onOpenChange={setEditing} title={sw.customers.edit}>
        <EditCustomer shopId={shop.id} customer={customer} onDone={() => setEditing(false)} />
      </WebDialog>
    </>
  );
}

function EditCustomer({
  shopId,
  customer,
  onDone,
}: {
  shopId: string;
  customer: ApiCustomer;
  onDone: () => void;
}) {
  const queryClient = useQueryClient();
  const [name, setName] = useState(customer.name);
  const [phone, setPhone] = useState(customer.phone ?? "");
  const [errors, setErrors] = useState<string[]>([]);
  const save = useMutation({
    mutationFn: () =>
      request(`shops/${shopId}/customers/${customer.id}`, {
        method: "PATCH",
        body: { name: name.trim(), phone: phone.trim() },
      }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["web", shopId, "statement"] }),
        queryClient.invalidateQueries({ queryKey: ["web", shopId, "customers"] }),
      ]);
      toast.success(sw.common.saved);
      onDone();
    },
    onError: (error) => setErrors(messagesOf(error)),
  });
  return (
    <form
      noValidate
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        save.mutate();
      }}
    >
      <Field label={sw.customers.name}>
        {(id) => <TextInput id={id} value={name} onChange={(e) => setName(e.target.value)} />}
      </Field>
      <Field label={`${sw.customers.phone} (${sw.common.optional})`}>
        {(id) => (
          <TextInput id={id} type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
        )}
      </Field>
      <ErrorBox messages={errors} />
      <PrimaryButton type="submit" disabled={save.isPending} className="mt-6">
        {sw.common.save}
      </PrimaryButton>
    </form>
  );
}
