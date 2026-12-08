import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Field, PrimaryButton, Segmented, TextInput } from "@/components/form";
import { Card, Page, PageHeader, SectionTitle } from "@/components/layout";
import { formatTsh } from "@/domain/money";
import { BackupActions } from "@/features/backup/BackupActions";
import { RestoreButton } from "@/features/backup/RestoreButton";
import { formatDate, formatTime, sw } from "@/i18n/sw";
import { applyThemeChoice, readThemeChoice, type ThemeChoice } from "@/lib/theme";
import { lastBackupAt } from "@/storage/backup";
import { isStoragePersisted } from "@/storage/indexeddb";
import { useLedger } from "@/store/ledger";

export const Route = createFileRoute("/settings")({
  head: () => ({ meta: [{ title: `${sw.settings.title} — dukaLedger` }] }),
  component: Settings,
});

function Settings() {
  const { shop, ledger } = useLedger();
  const [name, setName] = useState(shop?.name ?? "");
  const [location, setLocation] = useState(shop?.location ?? "");
  const [nameError, setNameError] = useState<string>();
  const [theme, setTheme] = useState<ThemeChoice>("system");
  const [lastBackup, setLastBackup] = useState<string | null>(null);
  const [persisted, setPersisted] = useState<boolean | null>(null);

  useEffect(() => {
    setTheme(readThemeChoice());
    setLastBackup(lastBackupAt());
    void isStoragePersisted().then(setPersisted);
  }, []);

  if (!shop) return null;

  async function saveShop(e: FormEvent) {
    e.preventDefault();
    const result = await ledger.updateShop({ name, location });
    if (result.ok) {
      setNameError(undefined);
      toast.success(sw.common.saved);
    } else {
      setNameError(sw.setup.nameRequired);
    }
  }

  return (
    <Page>
      <PageHeader title={sw.settings.title} back />

      <SectionTitle>{sw.settings.shop}</SectionTitle>
      <Card>
        <form onSubmit={saveShop} noValidate>
          <Field label={sw.setup.shopName} error={nameError} className="mt-0">
            {(id, describedBy) => (
              <TextInput
                id={id}
                aria-describedby={describedBy}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            )}
          </Field>
          <Field label={sw.setup.location}>
            {(id) => (
              <TextInput id={id} value={location} onChange={(e) => setLocation(e.target.value)} />
            )}
          </Field>
          <p className="mt-3 text-sm text-muted-foreground">
            {sw.setup.openingCash}: {formatTsh(shop.openingCash)} · {formatDate(shop.openingDate)}
          </p>
          <PrimaryButton type="submit" className="mt-4">
            {sw.common.save}
          </PrimaryButton>
        </form>
      </Card>

      <SectionTitle>{sw.settings.backup}</SectionTitle>
      <Card>
        <p className="text-sm text-muted-foreground">{sw.settings.backupHint}</p>
        <p className="mt-3 text-sm font-extrabold text-foreground">
          {lastBackup
            ? sw.settings.lastBackup(
                `${formatDate(lastBackup.slice(0, 10))} ${formatTime(lastBackup)}`,
              )
            : sw.settings.neverBackedUp}
        </p>
        <div className="mt-4">
          <BackupActions onDone={() => setLastBackup(lastBackupAt())} />
        </div>
        <div className="mt-6 border-t border-border pt-4">
          <p className="mb-3 text-sm text-muted-foreground">{sw.settings.restoreHint}</p>
          <RestoreButton />
        </div>
      </Card>

      <SectionTitle>{sw.settings.theme}</SectionTitle>
      <Segmented<ThemeChoice>
        label={sw.settings.theme}
        value={theme}
        onChange={(choice) => {
          applyThemeChoice(choice);
          setTheme(choice);
        }}
        options={[
          { value: "system", label: sw.settings.themeSystem },
          { value: "light", label: sw.settings.themeLight },
          { value: "dark", label: sw.settings.themeDark },
        ]}
      />

      <SectionTitle>{sw.settings.storage}</SectionTitle>
      <Card>
        <p className="text-sm text-muted-foreground">
          {persisted ? sw.settings.persisted : sw.settings.notPersisted}
        </p>
      </Card>

      <p className="mt-6 text-center text-sm text-muted-foreground">
        {sw.appName} · {sw.settings.version}
      </p>
    </Page>
  );
}
