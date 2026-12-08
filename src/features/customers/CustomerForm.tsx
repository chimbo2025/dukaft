import { useState, type FormEvent } from "react";
import { ErrorList, Field, PrimaryButton, TextInput } from "@/components/form";
import type { Customer } from "@/domain/records";
import { sw } from "@/i18n/sw";
import { customerErrorText } from "@/features/add/shared";
import { useLedger } from "@/store/ledger";

/** Add a customer, or edit one when `customer` is given. */
export function CustomerForm({
  customer,
  onSaved,
}: {
  customer?: Customer;
  onSaved: (customer: Customer) => void;
}) {
  const { ledger } = useLedger();
  const [name, setName] = useState(customer?.name ?? "");
  const [phone, setPhone] = useState(customer?.phone ?? "");
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const input = { name, phone };
      const result = customer
        ? await ledger.updateCustomer(customer.id, input)
        : await ledger.addCustomer(input);
      if (result.ok) onSaved(result.value);
      else setError(customerErrorText[result.error]);
    } catch (err) {
      console.error(err);
      setError(sw.errors.saveFailed);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="rounded-3xl bg-card p-4 shadow-sm">
      <Field label={sw.customers.name} className="mt-0">
        {(id) => (
          <TextInput
            id={id}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={sw.customers.namePlaceholder}
            autoComplete="off"
          />
        )}
      </Field>
      <Field label={`${sw.customers.phone} (${sw.common.optional})`}>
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
