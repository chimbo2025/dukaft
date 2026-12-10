import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { MessageSquareText, Plus, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Field, TextInput } from "@/components/form";
import { addDays, businessDate } from "@/domain/dates";
import type { Customer } from "@/domain/records";
import { describeRecord } from "@/features/records/describe";
import { RecordDetails } from "@/features/records/RecordDetails";
import { recordIcon, toneLook } from "@/features/records/look";
import { formatDate, formatTime, relativeDate, sw } from "@/i18n/sw";
import { cn } from "@/lib/utils";
import { can, has, messagesOf, query, request, type ApiRecord, type WebShop } from "@/web/api";
import { FORM_TYPES, RecordForm, type FormType } from "@/web/RecordForm";
import { WordsEntry } from "@/web/WordsEntry";
import { useShop } from "@/web/session";
import {
  ErrorBox,
  Loading,
  WebButton,
  WebDialog,
  WebHeader,
  recordKeys,
  selectClass,
  tableClass,
  tdClass,
  thClass,
  useProducts,
  useSuppliers,
} from "@/web/ui";

type Search = { add?: FormType };

export const Route = createFileRoute("/web/records")({
  head: () => ({ meta: [{ title: `${sw.web.menu.records} — ${sw.web.title}` }] }),
  validateSearch: (search: Record<string, unknown>): Search =>
    FORM_TYPES.includes(search["add"] as FormType) ? { add: search["add"] as FormType } : {},
  component: RecordsPage,
});

const PAGE = 100;

type RecordsResponse = {
  count: number;
  records: ApiRecord[];
  customers: Record<string, string>;
};

function customerMap(names: Record<string, string>, shopId: string): Map<string, Customer> {
  return new Map(
    Object.entries(names).map(([id, name]) => [id, { id, name, shopId, createdAt: "" }]),
  );
}

function RecordsPage() {
  const shop = useShop();
  const { add } = Route.useSearch();
  const navigate = Route.useNavigate();
  const readAll = can.readAll(shop.role);
  const today = businessDate();
  const [type, setType] = useState("");
  const [from, setFrom] = useState(readAll ? addDays(today, -6) : today);
  const [to, setTo] = useState(today);
  const [text, setText] = useState("");
  const [withVoided, setWithVoided] = useState(true);
  const [limit, setLimit] = useState(PAGE);
  const [openId, setOpenId] = useState<string | null>(null);
  const [words, setWords] = useState(false);

  const params = {
    type,
    from: readAll ? from : undefined,
    to: readAll ? to : undefined,
    q: text.trim(),
    voided: withVoided ? "include" : "exclude",
    limit,
  };
  const records = useQuery({
    queryKey: ["web", shop.id, "records", params],
    queryFn: () => request<RecordsResponse>(`shops/${shop.id}/records${query(params)}`),
    placeholderData: (previous) => previous,
  });
  const customers = useMemo(
    () => customerMap(records.data?.customers ?? {}, shop.id),
    [records.data, shop.id],
  );
  const supplierList = useSuppliers(shop, can.readAll(shop.role));
  const suppliers = useMemo(
    () => new Map((supplierList.data?.suppliers ?? []).map((x) => [x.id, x])),
    [supplierList.data],
  );
  const list = records.data?.records ?? [];

  function downloadCsv() {
    const rows = [
      [
        sw.common.date,
        sw.web.type,
        sw.common.description,
        sw.web.customer,
        sw.records.amount,
        sw.web.recordedBy,
        sw.web.status,
      ],
      ...list.map((r) => {
        const v = describeRecord(r, customers, suppliers);
        return [
          r.businessDate,
          v.label,
          v.title,
          "customerId" in r && r.customerId ? (customers.get(r.customerId)?.name ?? "") : "",
          v.amount,
          r.recordedBy?.name || r.recordedBy?.email || "",
          r.voidedAt ? sw.records.voided : sw.web.active,
        ];
      }),
    ];
    const csv = rows
      .map((row) => row.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }));
    link.download = `dukaledger-${from}-${to}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
  }

  return (
    <>
      <WebHeader
        title={sw.web.menu.records}
        subtitle={records.data ? sw.records.count(records.data.count) : undefined}
        actions={
          <>
            {list.length > 0 && <WebButton onClick={downloadCsv}>{sw.web.exportCsv}</WebButton>}
            {shop.isActive && has(shop, "web_records") && has(shop, "assistant") && (
              <WebButton onClick={() => setWords(true)}>
                <MessageSquareText className="h-4 w-4" aria-hidden />
                {sw.assistant.open}
              </WebButton>
            )}
            {shop.isActive && has(shop, "web_records") && (
              <WebButton
                variant="primary"
                onClick={() => void navigate({ search: { add: "sale" } })}
              >
                <Plus className="h-4 w-4" aria-hidden />
                {sw.web.newRecord}
              </WebButton>
            )}
          </>
        }
      />

      <div className="sheet mb-4 grid gap-3 rounded-[22px] p-4 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr_auto] lg:items-end">
        <label className="relative block">
          <span className="sr-only">{sw.common.search}</span>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <input
            className={cn(selectClass, "w-full pl-9")}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setLimit(PAGE);
            }}
            placeholder={sw.records.searchPlaceholder}
          />
        </label>
        <label className="block">
          <span className="sr-only">{sw.web.type}</span>
          <select
            className={cn(selectClass, "w-full")}
            value={type}
            onChange={(e) => setType(e.target.value)}
          >
            <option value="">{sw.common.all}</option>
            {[...FORM_TYPES, "dayClosing" as const].map((t) => (
              <option key={t} value={t}>
                {sw.recordTypes[t]}
              </option>
            ))}
          </select>
        </label>
        {readAll ? (
          <>
            <label className="block text-xs text-muted-foreground">
              {sw.common.from}
              <input
                type="date"
                className={cn(selectClass, "mt-1 w-full")}
                value={from}
                max={to}
                onChange={(e) => setFrom(e.target.value)}
              />
            </label>
            <label className="block text-xs text-muted-foreground">
              {sw.common.to}
              <input
                type="date"
                className={cn(selectClass, "mt-1 w-full")}
                value={to}
                min={from}
                max={today}
                onChange={(e) => setTo(e.target.value)}
              />
            </label>
          </>
        ) : (
          <p className="text-sm text-muted-foreground sm:col-span-2">{sw.web.todayOnly}</p>
        )}
        <label className="flex min-h-11 items-center gap-2 text-sm font-semibold text-foreground">
          <input
            type="checkbox"
            className="h-4 w-4 accent-[var(--primary)]"
            checked={withVoided}
            onChange={(e) => setWithVoided(e.target.checked)}
          />
          {sw.web.includeVoided}
        </label>
      </div>

      {records.isPending ? (
        <Loading />
      ) : records.isError ? (
        <ErrorBox messages={messagesOf(records.error)} />
      ) : list.length === 0 ? (
        <p className="sheet rounded-[22px] px-4 py-10 text-center text-sm text-muted-foreground">
          {sw.common.nothingFound}
        </p>
      ) : (
        <div className="sheet overflow-hidden rounded-[22px]">
          <table className={cn(tableClass, "hidden md:table")}>
            <thead>
              <tr>
                <th className={thClass}>{sw.common.date}</th>
                <th className={thClass}>{sw.web.type}</th>
                <th className={thClass}>{sw.common.description}</th>
                <th className={cn(thClass, "text-right")}>{sw.records.amount}</th>
                <th className={thClass}>{sw.web.recordedBy}</th>
              </tr>
            </thead>
            <tbody>
              {list.map((r) => {
                const v = describeRecord(r, customers, suppliers);
                const voided = r.voidedAt !== undefined;
                return (
                  <tr
                    key={r.id}
                    tabIndex={0}
                    onClick={() => setOpenId(r.id)}
                    onKeyDown={(e) => e.key === "Enter" && setOpenId(r.id)}
                    className={cn("cursor-pointer hover:bg-muted/60", voided && "opacity-60")}
                  >
                    <td className={cn(tdClass, "whitespace-nowrap")}>
                      {relativeDate(r.businessDate, today, addDays(today, -1))}
                      <span className="block text-xs text-muted-foreground">
                        {formatTime(r.createdAt)}
                      </span>
                    </td>
                    <td className={tdClass}>
                      <span className={cn("rounded-full px-2.5 py-1 text-xs font-bold", v.chip)}>
                        {v.label}
                      </span>
                    </td>
                    <td className={cn(tdClass, "max-w-xs")}>
                      <span
                        className={cn("block truncate font-semibold", voided && "line-through")}
                      >
                        {v.title}
                      </span>
                      {(v.detail || voided) && (
                        <span className="block truncate text-xs text-muted-foreground">
                          {voided && <b className="text-expense">{sw.records.voided} · </b>}
                          {v.detail}
                        </span>
                      )}
                    </td>
                    <td
                      className={cn(
                        tdClass,
                        "whitespace-nowrap text-right font-bold tabular-nums",
                        toneLook[v.tone].amount,
                        voided && "line-through",
                      )}
                    >
                      {v.amount}
                    </td>
                    <td className={cn(tdClass, "text-muted-foreground")}>
                      {r.recordedBy?.name || r.recordedBy?.email || "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <ul className="divide-y divide-border md:hidden">
            {list.map((r) => {
              const v = describeRecord(r, customers, suppliers);
              const Icon = recordIcon[r.type];
              const voided = r.voidedAt !== undefined;
              return (
                <li key={r.id}>
                  <button
                    type="button"
                    onClick={() => setOpenId(r.id)}
                    className={cn(
                      "flex w-full items-center gap-3 px-4 py-3 text-left",
                      voided && "opacity-60",
                    )}
                  >
                    <span
                      className={cn(
                        "grid h-10 w-10 shrink-0 place-items-center rounded-[14px]",
                        toneLook[v.tone].circle,
                      )}
                    >
                      <Icon className="h-[18px] w-[18px]" aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline gap-2">
                        <span
                          className={cn(
                            "min-w-0 flex-1 truncate font-bold",
                            voided && "line-through",
                          )}
                        >
                          {v.title}
                        </span>
                        <span
                          className={cn(
                            "shrink-0 text-sm font-bold tabular-nums",
                            toneLook[v.tone].amount,
                          )}
                        >
                          {v.amount}
                        </span>
                      </span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {voided && <b className="text-expense">{sw.records.voided} · </b>}
                        {[
                          v.detail || v.label,
                          relativeDate(r.businessDate, today, addDays(today, -1)),
                        ].join(" · ")}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {records.data && records.data.count > list.length && (
        <div className="mt-4 text-center">
          <WebButton onClick={() => setLimit((l) => l + PAGE)} disabled={records.isFetching}>
            {sw.web.loadMore}
          </WebButton>
        </div>
      )}

      <WebDialog
        open={add !== undefined}
        onOpenChange={(open) => !open && void navigate({ search: {} })}
        title={sw.web.newRecord}
        wide
      >
        {add && (
          <RecordForm
            key={add}
            shop={shop}
            type={add}
            onDone={() => void navigate({ search: {} })}
          />
        )}
      </WebDialog>

      <WebDialog open={words} onOpenChange={setWords} title={sw.assistant.title} wide>
        {words && <WordsEntry shop={shop} onDone={() => setWords(false)} />}
      </WebDialog>

      {openId && (
        <RecordDialog
          shop={shop}
          id={openId}
          customers={customers}
          onClose={() => setOpenId(null)}
        />
      )}
    </>
  );
}

/** One record with who made it; owners and managers can void or correct it. */
function RecordDialog({
  shop,
  id,
  customers,
  onClose,
}: {
  shop: WebShop;
  id: string;
  customers: Map<string, Customer>;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [mode, setMode] = useState<"view" | "void" | "correct">("view");
  const [reason, setReason] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const record = useQuery({
    queryKey: ["web", shop.id, "records", "one", id],
    queryFn: () => request<ApiRecord>(`shops/${shop.id}/records/${id}`),
  });
  const products = useProducts(shop);
  const productNames = useMemo(
    () =>
      new Map((products.data?.products ?? []).map((p) => [p.id, { name: p.name, unit: p.unit }])),
    [products.data],
  );
  const names = useMemo(() => {
    const map = new Map(customers);
    const r = record.data;
    if (r && "customerId" in r && r.customerId && r.customerName) {
      map.set(r.customerId, {
        id: r.customerId,
        name: r.customerName,
        shopId: shop.id,
        createdAt: "",
      });
    }
    return map;
  }, [customers, record.data, shop.id]);

  const voidIt = useMutation({
    mutationFn: () =>
      request<ApiRecord>(`shops/${shop.id}/records/${id}/void`, { body: { reason } }),
    onSuccess: () => {
      // Confirm first: refreshing the lists can re-render this dialog before it finishes.
      toast.success(sw.common.saved);
      setMode("view");
      setReason("");
      for (const key of recordKeys(shop.id)) void queryClient.invalidateQueries({ queryKey: key });
    },
    onError: (error) => setErrors(messagesOf(error)),
  });

  const r = record.data;
  const canChange =
    can.correct(shop.role) &&
    shop.isActive &&
    has(shop, "web_records") &&
    r &&
    !r.voidedAt &&
    r.type !== "dayClosing";
  const person = (p: ApiRecord["recordedBy"]) => (p ? p.name || p.email : "—");

  return (
    <WebDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={sw.records.detail}
      wide={mode === "correct"}
    >
      {record.isPending && <Loading />}
      {record.isError && <ErrorBox messages={messagesOf(record.error)} />}
      {r && mode === "correct" && <RecordForm shop={shop} correcting={r} onDone={onClose} />}
      {r && mode !== "correct" && (
        <>
          <RecordDetails record={r} customers={names} products={productNames} />
          <dl className="mt-4 grid gap-2 rounded-[18px] bg-muted p-4 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">{sw.web.recordedBy}</dt>
              <dd className="text-right font-semibold">{person(r.recordedBy)}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">{sw.web.receivedAt}</dt>
              <dd className="text-right font-semibold">
                {formatDate(r.receivedAt.slice(0, 10))} {formatTime(r.receivedAt)}
              </dd>
            </div>
            {r.voidedAt && (
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">{sw.web.voidedBy}</dt>
                <dd className="text-right font-semibold">{person(r.voidedBy ?? null)}</dd>
              </div>
            )}
          </dl>
          {canChange && mode === "view" && (
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              <WebButton variant="primary" onClick={() => setMode("correct")}>
                {sw.records.correct}
              </WebButton>
              <WebButton variant="danger" onClick={() => setMode("void")}>
                {sw.records.void}
              </WebButton>
            </div>
          )}
          {mode === "void" && (
            <form
              noValidate
              onSubmit={(e) => {
                e.preventDefault();
                if (!reason.trim()) setErrors([sw.records.voidReasonRequired]);
                else voidIt.mutate();
              }}
            >
              <p className="mt-4 text-sm text-muted-foreground">{sw.records.voidBody}</p>
              <Field label={sw.records.voidReason}>
                {(fieldId) => (
                  <TextInput
                    id={fieldId}
                    autoFocus
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder={sw.records.voidReasonPlaceholder}
                  />
                )}
              </Field>
              <ErrorBox messages={errors} />
              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                <WebButton onClick={() => setMode("view")}>{sw.common.cancel}</WebButton>
                <WebButton type="submit" variant="danger" disabled={voidIt.isPending}>
                  {sw.records.void}
                </WebButton>
              </div>
            </form>
          )}
        </>
      )}
    </WebDialog>
  );
}
