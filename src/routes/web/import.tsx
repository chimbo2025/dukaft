import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Navigate, createFileRoute } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { PrimaryButton } from "@/components/form";
import { sw } from "@/i18n/sw";
import { can, errorMessages, messagesOf, request, type ImportReport } from "@/web/api";
import { useSession, useShop } from "@/web/session";
import { ErrorBox, Panel, WebHeader, recordKeys } from "@/web/ui";

export const Route = createFileRoute("/web/import")({
  head: () => ({ meta: [{ title: `${sw.web.importTitle} — ${sw.web.title}` }] }),
  component: ImportPage,
});

function ImportPage() {
  const shop = useShop();
  const { refresh } = useSession();
  const queryClient = useQueryClient();
  const [file, setFile] = useState<File | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const upload = useMutation({
    mutationFn: (chosen: File) => {
      const form = new FormData();
      form.append("file", chosen);
      return request<ImportReport>(`shops/${shop.id}/import`, { method: "POST", form });
    },
    onSuccess: async (report) => {
      setErrors([]);
      await Promise.all(
        recordKeys(shop.id).map((key) => queryClient.invalidateQueries({ queryKey: key })),
      );
      if (report.openingUpdated) await refresh();
    },
    onError: (error) => setErrors(messagesOf(error)),
  });

  if (!can.manageShop(shop.role)) return <Navigate to="/web/records" replace />;
  const report = upload.data;

  return (
    <>
      <WebHeader title={sw.web.importTitle} />
      <Panel className="max-w-2xl">
        <p className="text-sm text-muted-foreground">{sw.web.importHint}</p>
        <form
          noValidate
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            if (file) upload.mutate(file);
          }}
        >
          <label className="mt-4 block text-[13px] text-muted-foreground">
            {sw.web.chooseFile}
            <input
              type="file"
              accept="application/json,.json"
              className="mt-1 block w-full rounded-[14px] border border-border bg-card p-3 text-sm file:mr-3 file:rounded-[10px] file:border-0 file:bg-muted file:px-3 file:py-2 file:font-bold"
              onChange={(e) => {
                setFile(e.target.files?.[0] ?? null);
                upload.reset();
              }}
            />
          </label>
          <ErrorBox messages={errors} />
          <PrimaryButton
            type="submit"
            disabled={!file || upload.isPending || !shop.isActive}
            className="mt-6"
          >
            {sw.web.importButton}
          </PrimaryButton>
        </form>
        {report && (
          <div
            role="status"
            className="mt-5 space-y-1 rounded-[18px] bg-sale-soft p-4 text-sm font-semibold text-sale"
          >
            <p>{sw.web.importDone(report.recordsAdded, report.customersAdded)}</p>
            <p>{sw.web.importSkipped(report.recordsSkipped + report.customersSkipped)}</p>
            {report.openingUpdated && <p>{sw.web.importOpening}</p>}
            {report.rejected.length > 0 && (
              <div className="pt-2 text-expense">
                <p>{sw.web.importRejected(report.rejected.length)}</p>
                <ul className="mt-1 list-inside list-disc font-normal">
                  {[...new Set(report.rejected.flatMap((r) => errorMessages(r.errors)))].map(
                    (m) => (
                      <li key={m}>{m}</li>
                    ),
                  )}
                </ul>
              </div>
            )}
          </div>
        )}
      </Panel>
    </>
  );
}
