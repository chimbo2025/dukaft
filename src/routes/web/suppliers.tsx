import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Navigate } from "@tanstack/react-router";
import { Pencil, Plus, Search } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Field, PrimaryButton, TextInput } from "@/components/form";
import { Initials } from "@/components/layout";
import { formatTsh } from "@/domain/money";
import { sw } from "@/i18n/sw";
import { cn } from "@/lib/utils";
import { can, has, messagesOf, request, type ApiSupplier } from "@/web/api";
import { RecordForm } from "@/web/RecordForm";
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
  useSuppliers,
} from "@/web/ui";

export const Route = createFileRoute("/web/suppliers")({
  head: () => ({ meta: [{ title: `${sw.web.menu.suppliers} — ${sw.web.title}` }] }),
  component: SuppliersPage,
});

function SuppliersPage() {
  const shop = useShop();
  const allowed = can.readAll(shop.role);
  const suppliers = useSuppliers(shop, allowed);
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<ApiSupplier | "new" | null>(null);
  const [paying, setPaying] = useState<ApiSupplier | null>(null);
  const mayEdit = shop.isActive && has(shop, "web_records");

  if (!allowed) return <Navigate to="/web/records" replace />;

  const q = search.trim().toLocaleLowerCase();
  const all = suppliers.data?.suppliers ?? [];
  const list = all.filter(
    (s) => !q || s.name.toLocaleLowerCase().includes(q) || (s.phone ?? "").includes(q),
  );
  const owing = all.filter((s) => s.owed > 0).length;

  return (
    <>
      <WebHeader
        title={sw.web.menu.suppliers}
        subtitle={sw.suppliers.subtitle}
        actions={
          mayEdit && (
            <WebButton variant="primary" onClick={() => setEditing("new")}>
              <Plus className="h-4 w-4" aria-hidden />
              {sw.suppliers.add}
            </WebButton>
          )
        }
      />
      {suppliers.data && (
        <div className="mb-4 grid gap-3 sm:grid-cols-2">
          <StatCard
            label={sw.suppliers.totalOwed}
            value={suppliers.data.totalOwed}
            hint={`${sw.suppliers.title}: ${owing}`}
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
          placeholder={sw.suppliers.searchPlaceholder}
        />
      </label>

      {suppliers.isPending ? (
        <Loading />
      ) : suppliers.isError ? (
        <ErrorBox messages={messagesOf(suppliers.error)} />
      ) : list.length === 0 ? (
        <p className="sheet rounded-[22px] px-4 py-10 text-center text-sm text-muted-foreground">
          {search ? sw.common.nothingFound : sw.suppliers.none}
        </p>
      ) : (
        <div className="sheet overflow-x-auto rounded-[22px]">
          <table className={tableClass}>
            <thead>
              <tr>
                <th className={thClass}>{sw.suppliers.name}</th>
                <th className={cn(thClass, "hidden sm:table-cell")}>{sw.suppliers.phone}</th>
                <th className={cn(thClass, "text-right")}>{sw.customers.amountHeading}</th>
                <th className={thClass} />
              </tr>
            </thead>
            <tbody>
              {list.map((s) => (
                <tr key={s.id} className="hover:bg-muted/60">
                  <td className={tdClass}>
                    <div className="flex min-w-0 items-center gap-3">
                      <Initials name={s.name} className="h-9 w-9 text-xs" />
                      <span className="min-w-0 truncate font-semibold">{s.name}</span>
                    </div>
                  </td>
                  <td className={cn(tdClass, "hidden text-muted-foreground sm:table-cell")}>
                    {s.phone || "—"}
                  </td>
                  <td
                    className={cn(
                      tdClass,
                      "whitespace-nowrap text-right font-bold tabular-nums",
                      s.owed > 0 ? "text-deni" : "text-muted-foreground",
                    )}
                  >
                    {s.owed > 0 ? formatTsh(s.owed) : sw.suppliers.clear}
                  </td>
                  <td className={cn(tdClass, "whitespace-nowrap text-right")}>
                    {mayEdit && (
                      <div className="flex justify-end gap-2">
                        {s.owed > 0 && (
                          <WebButton onClick={() => setPaying(s)}>{sw.suppliers.pay}</WebButton>
                        )}
                        <WebButton onClick={() => setEditing(s)} aria-label={sw.suppliers.edit}>
                          <Pencil className="h-4 w-4" aria-hidden />
                        </WebButton>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <WebDialog
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
        title={editing === "new" ? sw.suppliers.add : sw.suppliers.edit}
      >
        {editing && (
          <SupplierForm
            key={editing === "new" ? "new" : editing.id}
            shopId={shop.id}
            supplier={editing === "new" ? undefined : editing}
            onDone={() => setEditing(null)}
          />
        )}
      </WebDialog>
      <WebDialog
        open={paying !== null}
        onOpenChange={(open) => !open && setPaying(null)}
        title={sw.suppliers.payTitle}
      >
        {paying && (
          <RecordForm
            shop={shop}
            type="supplierPayment"
            supplierId={paying.id}
            onDone={() => setPaying(null)}
          />
        )}
      </WebDialog>
    </>
  );
}

function SupplierForm({
  shopId,
  supplier,
  onDone,
}: {
  shopId: string;
  supplier?: ApiSupplier | undefined;
  onDone: () => void;
}) {
  const queryClient = useQueryClient();
  const [name, setName] = useState(supplier?.name ?? "");
  const [phone, setPhone] = useState(supplier?.phone ?? "");
  const [errors, setErrors] = useState<string[]>([]);
  const save = useMutation({
    mutationFn: () =>
      request(supplier ? `shops/${shopId}/suppliers/${supplier.id}` : `shops/${shopId}/suppliers`, {
        method: supplier ? "PATCH" : "POST",
        body: { name: name.trim(), phone: phone.trim() },
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["web", shopId, "suppliers"] });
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
        if (!name.trim()) setErrors([sw.suppliers.nameRequired]);
        else save.mutate();
      }}
    >
      <Field label={sw.suppliers.name}>
        {(id) => (
          <TextInput
            id={id}
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={sw.suppliers.namePlaceholder}
          />
        )}
      </Field>
      <Field label={`${sw.suppliers.phone} (${sw.common.optional})`}>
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
