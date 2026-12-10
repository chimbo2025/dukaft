import { useState, type FormEvent } from "react";
import { ErrorList, Field, PrimaryButton, TextInput } from "@/components/form";
import type { Supplier } from "@/domain/records";
import { customerErrorText } from "@/features/add/shared";
import { sw } from "@/i18n/sw";
import { useLedger } from "@/store/ledger";

const errorText = {
  ...customerErrorText,
  name_required: sw.suppliers.nameRequired,
  duplicate_name: sw.suppliers.duplicateName,
  not_found: sw.suppliers.notFound,
} as const;

/** Add a supplier, or edit one when `supplier` is given. */
export function SupplierForm({
  supplier,
  onSaved,
}: {
  supplier?: Supplier;
  onSaved: (supplier: Supplier) => void;
}) {
  const { ledger } = useLedger();
  const [name, setName] = useState(supplier?.name ?? "");
  const [phone, setPhone] = useState(supplier?.phone ?? "");
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const input = { name, phone };
      const result = supplier
        ? await ledger.updateSupplier(supplier.id, input)
        : await ledger.addSupplier(input);
      if (result.ok) onSaved(result.value);
      else setError(errorText[result.error]);
    } catch (err) {
      console.error(err);
      setError(sw.errors.saveFailed);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="glass rounded-[1.75rem] p-5">
      <Field label={sw.suppliers.name} className="mt-0">
        {(id) => (
          <TextInput
            id={id}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={sw.suppliers.namePlaceholder}
            autoComplete="off"
          />
        )}
      </Field>
      <Field label={`${sw.suppliers.phone} (${sw.common.optional})`}>
        {(id) => (
          <TextInput
            id={id}
            type="tel"
            inputMode="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder={sw.customers.phonePlaceholder}
            autoComplete="off"
          />
        )}
      </Field>
      <ErrorList errors={error ? [error] : []} />
      <PrimaryButton type="submit" disabled={busy} className="mt-4">
        {sw.common.save}
      </PrimaryButton>
    </form>
  );
}
