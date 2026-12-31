"use client";
import { useState } from "react";
import { api } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { Banner, Dialog, Skeleton, useToast } from "@/components/ui/kit";
import { Check, Field } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { OwnerOnly, useCentre } from "@/components/partner/centre";
import { LoadError, PageHead, Table } from "@/components/partner/bits";
import { lastSeen } from "@/components/partner/util";
import type { CentreStudents, Staff } from "@/components/partner/types";

export default function StaffPage() {
  return (
    <OwnerOnly>
      <StaffInner />
    </OwnerOnly>
  );
}

type Edit = { kind: "invite" } | { kind: "edit"; id: string; name: string; stages: string[] };

/** T18 Staff and T18b Invite a tutor. Tutors see only the levels picked here. */
function StaffInner() {
  const { overview: o } = useCentre();
  const { data, error, loading, reload } = useApi<Staff>("/partner/staff");
  const students = useApi<CentreStudents>("/partner/students");
  const [edit, setEdit] = useState<Edit | null>(null);
  const [cancelling, setCancelling] = useState<string | null>(null);
  const [rowError, setRowError] = useState<string | null>(null);
  const toast = useToast();

  const counts = new Map((students.data?.stages ?? []).map((s) => [s.name, s.count]));
  const levels = [...new Set([...(o.partner.stages ?? []), ...counts.keys()])];

  const cancel = async (id: string) => {
    setCancelling(id);
    setRowError(null);
    try {
      await api(`/partner/staff/invites/${id}`, { method: "DELETE" });
      reload();
      toast.show("Invite cancelled");
    } catch (e) {
      setRowError((e as Error).message);
    } finally {
      setCancelling(null);
    }
  };

  return (
    <>
      <PageHead
        title="Staff"
        sub="Tutors see students and scorecards, never earnings or the bank account"
        action={<Button size="md" icon="plus" onClick={() => setEdit({ kind: "invite" })}>Invite a tutor</Button>}
      />
      {rowError && <Banner tone="bad" icon="report">{rowError}</Banner>}
      {loading && !data ? (
        <div className="flex flex-col gap-4" aria-busy>
          <Skeleton className="h-[34px] rounded-[12px]" />
          {Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-4 w-full" />)}
        </div>
      ) : !data ? (
        <LoadError error={error} onRetry={reload} what="your staff" />
      ) : (
        <>
          <Table head={["Name", "Role", "Sees", "Last here", ""]} align={["l", "l", "l", "l", "r"]}>
            {data.members.map((m) => (
              <tr key={m.id}>
                <td className="font-bold">{m.name || m.email}</td>
                <td>{m.role === "owner" ? "Owner" : "Tutor"}</td>
                <td>{m.role === "owner" ? "Everything" : m.stages.join(", ") || "No levels yet"}</td>
                <td>{lastSeen(m.lastSeen)}</td>
                <td className="text-right">
                  {m.role === "tutor" && (
                    <button type="button" onClick={() => setEdit({ kind: "edit", id: m.id, name: m.name || m.email, stages: m.stages })} className="min-h-11 rounded-lg px-2 text-[13px] font-bold hover:bg-raised">
                      Edit
                    </button>
                  )}
                </td>
              </tr>
            ))}
            {data.invites.map((i) => (
              <tr key={i.id}>
                <td className="font-bold">{i.email}</td>
                <td>Invited</td>
                <td>{i.stages.join(", ")}</td>
                <td className="text-ink3">–</td>
                <td className="text-right">
                  <button type="button" disabled={cancelling === i.id} onClick={() => cancel(i.id)} className="min-h-11 rounded-lg px-2 text-[13px] font-bold hover:bg-raised disabled:text-ink4">
                    {cancelling === i.id ? "Cancelling" : "Cancel"}
                  </button>
                </td>
              </tr>
            ))}
          </Table>
          {data.members.length + data.invites.length === 1 && (
            <p className="text-[13px] text-ink2">Just you so far. Invite a tutor to let them follow the students at their levels.</p>
          )}
        </>
      )}

      <Dialog open={!!edit} onClose={() => setEdit(null)} label={edit?.kind === "edit" ? "Edit tutor" : "Invite a tutor"}>
        {edit && (
          <TutorForm
            key={edit.kind === "edit" ? edit.id : "invite"}
            edit={edit}
            levels={levels}
            counts={counts}
            onClose={() => setEdit(null)}
            onDone={(msg) => {
              setEdit(null);
              reload();
              toast.show(msg);
            }}
          />
        )}
      </Dialog>
      {toast.node}
    </>
  );
}

function TutorForm({ edit, levels, counts, onClose, onDone }: { edit: Edit; levels: string[]; counts: Map<string, number>; onClose: () => void; onDone: (msg: string) => void }) {
  const [email, setEmail] = useState("");
  const [stages, setStages] = useState<string[]>(edit.kind === "edit" ? edit.stages : []);
  const [busy, setBusy] = useState<"save" | "remove" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

  const run = async (what: "save" | "remove") => {
    setBusy(what);
    setError(null);
    try {
      if (edit.kind === "invite") {
        const r = await api<{ link: string; emailed?: boolean }>("/partner/staff/invite", { method: "POST", body: { email: email.trim().toLowerCase(), stages } });
        if (r.emailed) onDone(`Invite emailed to ${email.trim()}`);
        else {
          const copied = await navigator.clipboard.writeText(r.link).then(() => true, () => false);
          onDone(copied ? `The email didn't go out. Their link is copied, so send it to ${email.trim()} yourself.` : `The email didn't go out. Send ${email.trim()} this link: ${r.link}`);
        }
      } else if (what === "remove") {
        await api(`/partner/staff/${edit.id}`, { method: "DELETE" });
        onDone(`${edit.name} removed`);
      } else {
        await api(`/partner/staff/${edit.id}`, { method: "PATCH", body: { stages } });
        onDone("Saved");
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <h2 className="font-display text-[26px] leading-tight font-extrabold">{edit.kind === "invite" ? "Invite a tutor" : edit.name}</h2>
      {edit.kind === "invite" && <Field label="Email" type="email" inputMode="email" autoComplete="off" placeholder="name@example.com" value={email} onChange={(e) => setEmail(e.target.value)} autoFocus />}
      <div className="flex flex-col">
        <span className="pb-1 text-[14px] font-bold">Levels they see</span>
        {levels.length === 0 && <p className="text-[14px] text-ink2">Add the levels you teach in Centre profile first.</p>}
        {levels.map((l, i) => {
          const n = counts.get(l) ?? 0;
          return (
            <div key={l} className={i ? "border-t border-line" : ""}>
              <Check title={l} sub={`${n} ${n === 1 ? "student" : "students"}`} on={stages.includes(l)} onChange={(on) => setStages((s) => (on ? [...s, l] : s.filter((x) => x !== l)))} />
            </div>
          );
        })}
      </div>
      {error && <Banner tone="bad" icon="report">{error}</Banner>}
      <div className="flex flex-wrap items-center gap-2">
        <Button size="md" disabled={stages.length === 0 || (edit.kind === "invite" && !emailOk) || busy === "remove"} loading={busy === "save"} working={edit.kind === "invite" ? "Sending" : "Saving"} onClick={() => run("save")}>
          {edit.kind === "invite" ? "Send invite" : "Save"}
        </Button>
        <Button size="md" kind="quiet" onClick={onClose}>Cancel</Button>
        {edit.kind === "edit" && (
          <Button size="md" kind="dangerGhost" className="ml-auto" disabled={busy === "save"} loading={busy === "remove"} working="Removing" onClick={() => run("remove")}>
            Remove
          </Button>
        )}
      </div>
    </div>
  );
}
