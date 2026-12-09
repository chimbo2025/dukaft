import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Navigate, createFileRoute } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Field, PrimaryButton, Segmented, TextInput } from "@/components/form";
import { Initials } from "@/components/layout";
import { formatDate, sw } from "@/i18n/sw";
import { cn } from "@/lib/utils";
import { can, messagesOf, request, type Member, type Role } from "@/web/api";
import { useSession, useShop } from "@/web/session";
import {
  ErrorBox,
  Loading,
  WebButton,
  WebDialog,
  WebHeader,
  selectClass,
  tableClass,
  tdClass,
  thClass,
} from "@/web/ui";

export const Route = createFileRoute("/web/staff")({
  head: () => ({ meta: [{ title: `${sw.web.staffTitle} — ${sw.web.title}` }] }),
  component: StaffPage,
});

const ROLES: Role[] = ["owner", "manager", "employee"];

function StaffPage() {
  const shop = useShop();
  const { me, refresh } = useSession();
  const queryClient = useQueryClient();
  const [adding, setAdding] = useState(false);
  const [resetting, setResetting] = useState<Member | null>(null);
  const [removing, setRemoving] = useState<Member | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const key = ["web", shop.id, "staff"];
  const staff = useQuery({
    queryKey: key,
    queryFn: () => request<{ staff: Member[] }>(`shops/${shop.id}/staff`),
    enabled: can.manageShop(shop.role),
  });
  const done = async () => {
    await queryClient.invalidateQueries({ queryKey: key });
    setErrors([]);
  };
  const changeRole = useMutation({
    mutationFn: ({ id, role }: { id: number; role: Role }) =>
      request(`shops/${shop.id}/staff/${id}`, { method: "PATCH", body: { role } }),
    onSuccess: async (_, { id }) => {
      await done();
      toast.success(sw.common.saved);
      // Changing your own role changes what you may see.
      if (staff.data?.staff.find((m) => m.id === id)?.userId === me?.user.id) await refresh();
    },
    onError: (error) => setErrors(messagesOf(error)),
  });
  const remove = useMutation({
    mutationFn: (id: number) => request(`shops/${shop.id}/staff/${id}`, { method: "DELETE" }),
    onSuccess: async () => {
      setRemoving(null);
      await done();
    },
    onError: (error) => setErrors(messagesOf(error)),
  });

  if (!can.manageShop(shop.role)) return <Navigate to="/web/records" replace />;

  return (
    <>
      <WebHeader
        title={sw.web.staffTitle}
        subtitle={sw.web.staffHint}
        actions={
          shop.isActive && (
            <WebButton variant="primary" onClick={() => setAdding(true)}>
              <Plus className="h-4 w-4" aria-hidden />
              {sw.web.addPerson}
            </WebButton>
          )
        }
      />
      <StaffAllowance members={staff.data?.staff} />
      <ErrorBox messages={errors} />
      {staff.isPending ? (
        <Loading />
      ) : staff.isError ? (
        <ErrorBox messages={messagesOf(staff.error)} />
      ) : (
        <div className="sheet mt-4 overflow-x-auto rounded-[22px]">
          <table className={tableClass}>
            <thead>
              <tr>
                <th className={thClass}>{sw.web.personName}</th>
                <th className={thClass}>{sw.web.role}</th>
                <th className={cn(thClass, "hidden md:table-cell")}>{sw.web.lastLogin}</th>
                <th className={thClass}>
                  <span className="sr-only">{sw.common.edit}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {staff.data.staff.map((m) => {
                const isMe = m.userId === me?.user.id;
                return (
                  <tr key={m.id}>
                    <td className={tdClass}>
                      <div className="flex min-w-0 items-center gap-3">
                        <Initials name={m.name || m.email} className="h-9 w-9 text-xs" />
                        <div className="min-w-0">
                          <p className="truncate font-semibold">
                            {m.name || m.email}
                            {isMe && (
                              <span className="ml-2 text-xs text-muted-foreground">
                                ({sw.web.you})
                              </span>
                            )}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">{m.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className={tdClass}>
                      <select
                        aria-label={`${sw.web.role}: ${m.name || m.email}`}
                        className={selectClass}
                        value={m.role}
                        disabled={!shop.isActive || changeRole.isPending}
                        onChange={(e) =>
                          changeRole.mutate({ id: m.id, role: e.target.value as Role })
                        }
                      >
                        {ROLES.map((r) => (
                          <option key={r} value={r}>
                            {sw.web.roles[r]}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className={cn(tdClass, "hidden text-muted-foreground md:table-cell")}>
                      {m.lastLogin ? formatDate(m.lastLogin.slice(0, 10)) : sw.web.never}
                    </td>
                    <td className={cn(tdClass, "text-right")}>
                      {!isMe && shop.isActive && (
                        <div className="flex flex-wrap justify-end gap-2">
                          <WebButton onClick={() => setResetting(m)}>
                            {sw.web.resetPassword}
                          </WebButton>
                          <WebButton variant="danger" onClick={() => setRemoving(m)}>
                            {sw.web.remove}
                          </WebButton>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <WebDialog open={adding} onOpenChange={setAdding} title={sw.web.addPerson}>
        <AddPerson
          shopId={shop.id}
          onDone={async () => {
            setAdding(false);
            await done();
          }}
        />
      </WebDialog>

      <WebDialog
        open={resetting !== null}
        onOpenChange={(open) => !open && setResetting(null)}
        title={sw.web.resetPassword}
        description={resetting ? resetting.name || resetting.email : undefined}
      >
        {resetting && (
          <ResetPassword shopId={shop.id} member={resetting} onDone={() => setResetting(null)} />
        )}
      </WebDialog>

      <WebDialog
        open={removing !== null}
        onOpenChange={(open) => !open && setRemoving(null)}
        title={removing ? sw.web.removeTitle(removing.name || removing.email) : ""}
        description={sw.web.removeBody}
      >
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          <WebButton onClick={() => setRemoving(null)}>{sw.common.cancel}</WebButton>
          <WebButton
            variant="danger"
            disabled={remove.isPending}
            onClick={() => removing && remove.mutate(removing.id)}
          >
            {sw.web.remove}
          </WebButton>
        </div>
      </WebDialog>
    </>
  );
}

function AddPerson({ shopId, onDone }: { shopId: string; onDone: () => Promise<void> }) {
  const [form, setForm] = useState({ name: "", email: "", password: "", role: "employee" as Role });
  const [errors, setErrors] = useState<string[]>([]);
  const save = useMutation({
    mutationFn: () =>
      request(`shops/${shopId}/staff`, {
        body: { ...form, name: form.name.trim(), email: form.email.trim() },
      }),
    onSuccess: async () => {
      toast.success(sw.common.saved);
      await onDone();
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
      <Field label={sw.web.personName}>
        {(id) => (
          <TextInput
            id={id}
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
        )}
      </Field>
      <Field label={sw.web.email}>
        {(id) => (
          <TextInput
            id={id}
            type="email"
            autoComplete="off"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            placeholder={sw.web.emailPlaceholder}
          />
        )}
      </Field>
      <div className="mt-4">
        <p className="mb-1 px-1 text-[13px] text-muted-foreground">{sw.web.role}</p>
        <Segmented
          label={sw.web.role}
          value={form.role}
          onChange={(role) => setForm({ ...form, role })}
          options={ROLES.map((r) => ({ value: r, label: sw.web.roles[r] }))}
        />
      </div>
      <Field label={sw.web.firstPassword} hint={sw.web.firstPasswordHint}>
        {(id, describedBy) => (
          <TextInput
            id={id}
            aria-describedby={describedBy}
            type="text"
            autoComplete="new-password"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
          />
        )}
      </Field>
      <ErrorBox messages={errors} />
      <PrimaryButton type="submit" disabled={save.isPending} className="mt-6">
        {sw.web.addPerson}
      </PrimaryButton>
    </form>
  );
}

function ResetPassword({
  shopId,
  member,
  onDone,
}: {
  shopId: string;
  member: Member;
  onDone: () => void;
}) {
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const save = useMutation({
    mutationFn: () =>
      request(`shops/${shopId}/staff/${member.id}/password`, { body: { password } }),
    onSuccess: () => {
      toast.success(sw.web.passwordChanged);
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
      <Field label={sw.web.newPassword}>
        {(id) => (
          <TextInput
            id={id}
            type="text"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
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

/** What the package allows: no staff at all, or how many of the limit are used. */
function StaffAllowance({ members }: { members: Member[] | undefined }) {
  const shop = useShop();
  const { features, limits } = shop.package;
  if (!features.includes("staff")) {
    return (
      <p className="mb-4 rounded-[18px] bg-deni-soft p-4 text-sm font-semibold text-deni">
        {sw.package.missing(sw.package.features["staff"]!)}
      </p>
    );
  }
  if (limits.staff === null || !members) return null;
  const used = members.filter((m) => m.role !== "owner").length;
  return (
    <p className="mb-4 text-sm text-muted-foreground">
      {sw.package.staffCount(used, limits.staff)}
    </p>
  );
}
