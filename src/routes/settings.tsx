import { createFileRoute, Link } from "@tanstack/react-router";
import { HardDrive, Info, Moon, Package, Truck } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Field, PrimaryButton, Segmented, TextInput } from "@/components/form";
import {
  Card,
  IconTile,
  Initials,
  Page,
  PageHeader,
  SectionTitle,
  Sheet,
} from "@/components/layout";
import { formatTsh } from "@/domain/money";
import { BackupActions } from "@/features/backup/BackupActions";
import { RestoreButton } from "@/features/backup/RestoreButton";
import { formatDate, formatTime, sw } from "@/i18n/sw";
import { applyThemeChoice, readThemeChoice, type ThemeChoice } from "@/lib/theme";
import { lastBackupAt } from "@/storage/backup";
import { isStoragePersisted } from "@/storage/indexeddb";
import { useLedger } from "@/store/ledger";
import { SyncCard } from "@/features/sync/SyncCard";
import { PinSettings } from "@/features/lock/PinSettings";
import { useSyncRole } from "@/sync/provider";

export const Route = createFileRoute("/settings")({
  head: () => ({ meta: [{ title: `${sw.settings.title} — dukaLedger` }] }),
  component: Settings,
});

function Settings() {
  const { shop, ledger, records, customers, products, suppliers } = useLedger();
  const [name, setName] = useState(shop?.name ?? "");
  const [location, setLocation] = useState(shop?.location ?? "");
  const [nameError, setNameError] = useState<string>();
  const [margin, setMargin] = useState(shop?.margin?.toString() ?? "");
  const [marginError, setMarginError] = useState<string>();
  const [theme, setTheme] = useState<ThemeChoice>("system");
  const [lastBackup, setLastBackup] = useState<string | null>(null);
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const role = useSyncRole();
  // Shop details on a linked phone come from the server; only the owner changes them.
  const mayEditShop = role === null || role === "owner";
  useEffect(() => {
    setName(shop?.name ?? "");
    setLocation(shop?.location ?? "");
    setMargin(shop?.margin?.toString() ?? "");
  }, [shop?.name, shop?.location, shop?.margin]);

  useEffect(() => {
    setTheme(readThemeChoice());
    setLastBackup(lastBackupAt());
    void isStoragePersisted().then(setPersisted);
  }, []);

  if (!shop) return null;

  async function saveShop(e: FormEvent) {
    e.preventDefault();
    const typed = margin.trim();
    const marginValue = typed === "" ? null : /^\d+$/.test(typed) ? Number(typed) : NaN;
    const result = await ledger.updateShop({ name, location, margin: marginValue });
    if (result.ok) {
      setNameError(undefined);
      setMarginError(undefined);
      toast.success(sw.common.saved);
    } else {
      setNameError(result.error === "name_required" ? sw.setup.nameRequired : undefined);
      setMarginError(result.error === "margin_invalid" ? sw.settings.marginInvalid : undefined);
    }
  }

  const closings = records.filter((r) => r.type === "dayClosing" && r.voidedAt === undefined);

  return (
    <Page>
      <PageHeader title={sw.settings.title} back />
      {/* Profile: big avatar, name, place (.prof). */}
      <div className="pt-1 text-center">
        <Initials name={shop.name} className="mx-auto mb-2.5 h-[86px] w-[86px] text-[28px]" />
        <h1 className="text-[22px] font-bold text-foreground">{shop.name}</h1>
        <p className="text-[13.5px] text-muted-foreground">
          {[shop.location, `${sw.settings.since} ${formatDate(shop.openingDate)}`]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </div>

      {/* Three counts (.stats). */}
      <div className="my-[18px] grid grid-cols-3 gap-2.5">
        {(
          [
            ["/records", records.filter((r) => r.voidedAt === undefined).length, sw.records.title],
            ["/customers", customers.length, sw.customers.title],
            ["/closing", closings.length, sw.settings.closedDays],
          ] as const
        ).map(([to, n, label]) => (
          <Link
            key={to}
            to={to}
            className="sheet rounded-[18px] p-3 text-center active:scale-[0.98]"
          >
            <b className="block text-xl font-bold tabular-nums text-foreground">{n}</b>
            <small className="block truncate text-xs text-muted-foreground">{label}</small>
          </Link>
        ))}
      </div>

      {/* Settings rows in one card (.card and .row). */}
      <Sheet>
        <div className="py-[13px]">
          <div className="mb-3 flex items-center gap-3">
            <IconTile icon={Moon} />
            <div className="min-w-0 flex-1">
              <b className="block text-[14.5px] font-bold text-foreground">{sw.settings.theme}</b>
              <small className="block text-[12.5px] text-muted-foreground">
                {
                  {
                    system: sw.settings.themeSystem,
                    light: sw.settings.themeLight,
                    dark: sw.settings.themeDark,
                  }[theme]
                }
              </small>
            </div>
          </div>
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
        </div>
        <Link
          to="/products"
          className="flex min-h-14 items-center gap-3 py-[13px] active:opacity-80"
        >
          <IconTile icon={Package} />
          <div className="min-w-0 flex-1">
            <b className="block text-[14.5px] font-bold text-foreground">{sw.products.title}</b>
            <small className="block text-[12.5px] text-muted-foreground">
              {sw.products.settingsHint(products.filter((p) => !p.archivedAt).length)}
            </small>
          </div>
        </Link>
        {role !== "employee" && (
          <Link
            to="/suppliers"
            className="flex min-h-14 items-center gap-3 py-[13px] active:opacity-80"
          >
            <IconTile icon={Truck} />
            <div className="min-w-0 flex-1">
              <b className="block text-[14.5px] font-bold text-foreground">{sw.suppliers.title}</b>
              <small className="block text-[12.5px] text-muted-foreground">
                {sw.suppliers.settingsHint(suppliers.length)}
              </small>
            </div>
          </Link>
        )}
        <div className="flex min-h-14 items-center gap-3 py-[13px]">
          <IconTile icon={HardDrive} tone={persisted === false ? "deni" : "default"} />
          <div className="min-w-0 flex-1">
            <b className="block text-[14.5px] font-bold text-foreground">{sw.settings.storage}</b>
            <small className="block text-[12.5px] text-muted-foreground">
              {persisted ? sw.settings.persisted : sw.settings.notPersisted}
            </small>
          </div>
        </div>
        <div className="flex min-h-14 items-center gap-3 py-[13px]">
          <IconTile icon={Info} />
          <div className="min-w-0 flex-1">
            <b className="block text-[14.5px] font-bold text-foreground">{sw.settings.about}</b>
            <small className="block text-[12.5px] text-muted-foreground">
              {sw.appName} · {sw.settings.version}
            </small>
          </div>
        </div>
      </Sheet>

      <SectionTitle>{sw.lock.section}</SectionTitle>
      <PinSettings />

      <SectionTitle>{sw.sync.title}</SectionTitle>
      <SyncCard />

      <SectionTitle>{sw.settings.backup}</SectionTitle>
      <Card>
        <p className="text-[13.5px] text-muted-foreground">{sw.settings.backupHint}</p>
        <p className="mt-3 text-sm font-bold text-foreground">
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
          <p className="mb-3 text-[13.5px] text-muted-foreground">{sw.settings.restoreHint}</p>
          <RestoreButton />
        </div>
      </Card>

      <SectionTitle>{sw.settings.shop}</SectionTitle>
      <Card>
        <form onSubmit={saveShop} noValidate>
          <fieldset disabled={!mayEditShop} className="contents">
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
            <Field label={sw.settings.margin} hint={sw.settings.marginHint} error={marginError}>
              {(id, describedBy) => (
                <TextInput
                  id={id}
                  aria-describedby={describedBy}
                  inputMode="numeric"
                  maxLength={2}
                  value={margin}
                  onChange={(e) => setMargin(e.target.value.replace(/\D/g, ""))}
                />
              )}
            </Field>
            <p className="mt-3 text-[13px] text-muted-foreground">
              {sw.setup.openingCash}: {formatTsh(shop.openingCash)} · {formatDate(shop.openingDate)}
            </p>
            {mayEditShop && (
              <PrimaryButton type="submit" className="mt-4">
                {sw.common.save}
              </PrimaryButton>
            )}
          </fieldset>
        </form>
      </Card>
    </Page>
  );
}
