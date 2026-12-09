import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { Plus, Search } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Field, PrimaryButton, TextInput } from "@/components/form";
import { Initials } from "@/components/layout";
import { formatTsh } from "@/domain/money";
import { sw } from "@/i18n/sw";
import { cn } from "@/lib/utils";
import { can, has, messagesOf, request } from "@/web/api";
import { useShop } from "@/web/session";
import {
  ErrorBox,
  Loading,
  StatCard,
  WebButton,
  WebDialog,
  WebHeader,
  selectClass,
  tableClass,
  tdClass,
  thClass,
  useCustomers,
} from "@/web/ui";

export const Route = createFileRoute("/web/customers/")({
  head: () => ({ meta: [{ title: `${sw.web.menu.customers} — ${sw.web.title}` }] }),
  component: CustomersPage,
});

function CustomersPage() {
  const shop = useShop();
  const customers = useCustomers(shop);
  const [search, setSearch] = useState("");
  const [adding, setAdding] = useState(false);
  const statements = can.readAll(shop.role) && has(shop, "statements");

  const q = search.trim().toLocaleLowerCase();
  const list = (customers.data?.customers ?? []).filter(
    (c) => !q || c.name.toLocaleLowerCase().includes(q) || (c.phone ?? "").includes(q),
  );
  const owing = (customers.data?.customers ?? []).filter((c) => c.balance > 0).length;

  return (
    <>
      <WebHeader
        title={sw.web.menu.customers}
        subtitle={sw.customers.subtitle}
        actions={
          shop.isActive &&
          has(shop, "web_records") && (
            <WebButton variant="primary" onClick={() => setAdding(true)}>
              <Plus className="h-4 w-4" aria-hidden />
              {sw.customers.add}
            </WebButton>
          )
        }
      />
      {customers.data && (
        <div className="mb-4 grid gap-3 sm:grid-cols-2">
          <StatCard
            label={sw.customers.totalOwed}
            value={customers.data.totalOwed}
            hint={sw.home.debtors(owing)}
            tone="deni"
          />
        </div>
      )}
      <label className="relative mb-4 block max-w-md">
        <span className="sr-only">{sw.common.search}</span>
        <Search
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden
        />
        <input
          className={cn(selectClass, "w-full pl-9")}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={sw.customers.searchPlaceholder}
        />
      </label>

      {customers.isPending ? (
        <Loading />
      ) : customers.isError ? (
        <ErrorBox messages={messagesOf(customers.error)} />
      ) : list.length === 0 ? (
        <p className="sheet rounded-[22px] px-4 py-10 text-center text-sm text-muted-foreground">
          {search ? sw.common.nothingFound : sw.customers.none}
        </p>
      ) : (
        <div className="sheet overflow-x-auto rounded-[22px]">
          <table className={tableClass}>
            <thead>
              <tr>
                <th className={thClass}>{sw.customers.name}</th>
                <th className={cn(thClass, "hidden sm:table-cell")}>{sw.customers.phone}</th>
                <th className={cn(thClass, "text-right")}>{sw.customers.amountHeading}</th>
              </tr>
            </thead>
            <tbody>
              {list.map((c) => (
                <tr key={c.id} className="hover:bg-muted/60">
                  <td className={tdClass}>
                    <div className="flex min-w-0 items-center gap-3">
                      <Initials name={c.name} className="h-9 w-9 text-xs" />
                      {statements ? (
                        <Link
                          to="/web/customers/$id"
                          params={{ id: c.id }}
                          className="min-w-0 truncate font-semibold text-foreground hover:text-primary"
                        >
                          {c.name}
                        </Link>
                      ) : (
                        <span className="min-w-0 truncate font-semibold">{c.name}</span>
                      )}
                    </div>
                  </td>
                  <td className={cn(tdClass, "hidden text-muted-foreground sm:table-cell")}>
                    {c.phone || "—"}
                  </td>
                  <td
                    className={cn(
                      tdClass,
                      "whitespace-nowrap text-right font-bold tabular-nums",
                      c.balance > 0 ? "text-deni" : "text-muted-foreground",
                    )}
                  >
                    {c.balance > 0 ? formatTsh(c.balance) : sw.customers.clear}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <WebDialog open={adding} onOpenChange={setAdding} title={sw.customers.add}>
        <CustomerForm shopId={shop.id} onDone={() => setAdding(false)} />
      </WebDialog>
    </>
  );
}

function CustomerForm({ shopId, onDone }: { shopId: string; onDone: () => void }) {
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const save = useMutation({
    mutationFn: () =>
      request(`shops/${shopId}/customers`, { body: { name: name.trim(), phone: phone.trim() } }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["web", shopId, "customers"] });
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
        if (!name.trim()) setErrors([sw.customers.nameRequired]);
        else save.mutate();
      }}
    >
      <Field label={sw.customers.name}>
        {(id) => (
          <TextInput
            id={id}
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={sw.customers.namePlaceholder}
          />
        )}
      </Field>
      <Field label={`${sw.customers.phone} (${sw.common.optional})`}>
        {(id) => (
          <TextInput
            id={id}
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder={sw.customers.phonePlaceholder}
          />
        )}
      </Field>
      <ErrorBox messages={errors} />
      <PrimaryButton type="submit" disabled={save.isPending} className="mt-6">
        {sw.common.save}
      </PrimaryButton>
    </form>
  );
}
