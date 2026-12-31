"use client";
import { useState } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useApi } from "@/lib/use-api";
import { Gate } from "@/components/gate";
import { Cell, ErrorLine, Header, Hero, LoadError, Option, Page, Panel, Row, Table, TableSkeleton, errText, inputCls, useMyCourses, when } from "@/components/admin/kit";
import { useBodies } from "@/components/admin/catalogue-bits";
import { Avatar, Dialog, useToast } from "@/components/ui/kit";
import { Button } from "@/components/ui/button";
import { Check } from "@/components/ui/form";

type Admin = {
  id: string;
  name: string | null;
  phone: string | null;
  email: string | null;
  role: "content_admin" | "super_admin";
  courses: { id: string; code: string }[];
  lastActive: string | null;
  stages?: string[];
};
type Invite = { id: string; contact: string; role: string; courseIds: string[]; createdAt: string; stages?: string[] };

export default function AdminsPage() {
  return (
    <Gate need="super">
      <Admins />
    </Gate>
  );
}

/** K44: three roles only. Content admins are limited to what they look after. */
function Admins() {
  const { me } = useAuth();
  const { data, error, reload } = useApi<{ admins: Admin[]; invites: Invite[] }>("/admin/admins");
  const { data: courses } = useMyCourses();
  const [open, setOpen] = useState(false);
  const [remove, setRemove] = useState<Admin | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const toast = useToast();
  const code = (id: string) => courses?.courses.find((c) => c.id === id)?.code ?? "a course";
  const looksAfter = (role: string, codes: string[], stages?: string[]) =>
    role === "super_admin" ? "Everything" : [...(stages ?? []).map((s) => `${s}, all levels`), ...codes].join(", ") || "Nothing yet";

  async function run(key: string, fn: () => Promise<unknown>, ok?: string) {
    setBusy(key);
    setErr(null);
    try {
      await fn();
      if (ok) toast.show(ok);
      reload();
    } catch (e) {
      setErr(errText(e));
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <Header title="Admins">
        <Button size="md" className="h-12" icon="plus" onClick={() => setOpen(true)}>Invite admin</Button>
      </Header>
      <Page>
        {err && <ErrorLine>{err}</ErrorLine>}
        {error && !data ? (
          <LoadError onRetry={reload} />
        ) : !data ? (
          <TableSkeleton rows={4} />
        ) : (
          <>
            <Table cols={[{ label: "Name" }, { label: "Role" }, { label: "Looks after" }, { label: "Latest upload" }, { label: <span className="sr-only">Remove</span> }]}>
              {data.admins.map((a) => (
                <Row key={a.id}>
                  <Cell strong>{a.name ?? a.email ?? a.phone}</Cell>
                  <Cell>{a.role === "super_admin" ? "Super admin" : "Content admin"}</Cell>
                  <Cell>{looksAfter(a.role, a.courses.map((c) => c.code), a.stages)}</Cell>
                  <Cell>{a.lastActive ? when(a.lastActive, false) : "–"}</Cell>
                  <Cell align="right">
                    {a.id !== me?.id && (
                      <button type="button" onClick={() => setRemove(a)} className="h-11 rounded-[10px] px-3 text-[14px] font-bold text-ink hover:bg-raised">Remove</button>
                    )}
                  </Cell>
                </Row>
              ))}
            </Table>
            {!!data.invites.length && (
              <Panel title="Invited, not signed in yet">
                <ul className="flex flex-col">
                  {data.invites.map((i) => (
                    <li key={i.id} className="flex items-center gap-3 border-b border-line py-3 last:border-b-0">
                      <Avatar name={i.contact.replace(/@.*/, "").replace(/[._]/g, " ")} size={40} />
                      <span className="flex min-w-0 flex-1 flex-col">
                        <strong className="truncate text-[16px]">{i.contact}</strong>
                        <span className="text-[14px] text-ink2">
                          {i.role === "super_admin" ? "Super admin" : "Content admin"}, {looksAfter(i.role, i.courseIds.map(code), i.stages)}
                        </span>
                      </span>
                      <Button kind="quiet" size="sm" className="h-11" loading={busy === i.id} onClick={() => run(i.id, () => api(`/admin/invites/${i.id}`, { method: "DELETE" }), "Invite cancelled")}>Cancel invite</Button>
                    </li>
                  ))}
                </ul>
              </Panel>
            )}
            {data.admins.length <= 1 && !data.invites.length && (
              <Hero glyph="users" title="Just you so far" action={<Button size="md" className="h-12" onClick={() => setOpen(true)}>Invite admin</Button>}>
                Invite course reps and tutors to upload and check papers for the courses they know.
              </Hero>
            )}
          </>
        )}
      </Page>
      {open && <InviteDialog onClose={() => setOpen(false)} onDone={(r) => {
            setOpen(false);
            const how = r.emailed ? "We emailed them a link to /admin." : "No email went out, so send them the /admin link yourself.";
            toast.show(r.granted ? "Role given" : "Invite saved", r.granted ? `They have it now. ${how}` : `Their role starts when they first sign in. ${how}`);
            reload();
          }} />}
      <Dialog open={!!remove} onClose={() => setRemove(null)} label="Remove admin">
        <h2 className="font-display text-[26px] leading-tight font-extrabold tracking-[-0.02em]">Remove {remove?.name ?? "this admin"}?</h2>
        <p className="text-[16px] leading-relaxed text-ink2">They go back to being a student. What they uploaded stays.</p>
        <div className="flex items-center gap-2">
          <Button kind="danger" size="md" className="h-12" loading={busy === "remove"} onClick={() => { const a = remove!; setRemove(null); run("remove", () => api(`/admin/admins/${a.id}`, { method: "PATCH", body: { role: "student", courseIds: [] } }), "Admin removed"); }}>Remove</Button>
          <Button kind="quiet" size="md" className="h-12" onClick={() => setRemove(null)}>Keep</Button>
        </div>
      </Dialog>
      {toast.node}
    </>
  );
}

/** K45 */
function InviteDialog({ onClose, onDone }: { onClose: () => void; onDone: (r: { granted?: boolean; emailed?: boolean }) => void }) {
  const { data: courses } = useMyCourses();
  const { data: bodies } = useBodies();
  const [contact, setContact] = useState("");
  const [role, setRole] = useState<"content_admin" | "super_admin">("content_admin");
  const [sel, setSel] = useState<string[]>([]);
  const [stages, setStages] = useState<string[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const bodyIds = new Set(bodies?.bodies.flatMap((b) => b.stages.flatMap((s) => s.papers.map((p) => p.id))) ?? []);
  // Professional papers are picked as a whole body ("ICAN, all levels"); the rest one course at a time.
  const single = (courses?.courses ?? []).filter((c) => !bodyIds.has(c.id));
  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const none = role === "content_admin" && !sel.length && !stages.length;

  async function send() {
    setBusy(true);
    setErr(null);
    try {
      const fromBodies = (bodies?.bodies ?? []).filter((b) => stages.includes(b.shortCode)).flatMap((b) => b.stages.flatMap((s) => s.papers.map((p) => p.id)));
      const r = await api<{ granted?: boolean; emailed?: boolean }>("/admin/admins/invite", { method: "POST", body: { contact: contact.trim(), role, courseIds: role === "super_admin" ? [] : [...sel, ...fromBodies], stages: role === "super_admin" ? [] : stages } });
      onDone(r);
    } catch (e) {
      setErr(errText(e));
      setBusy(false);
    }
  }

  return (
    <Dialog open onClose={onClose} label="Invite an admin">
      <h2 className="font-display text-[26px] leading-tight font-extrabold tracking-[-0.02em]">Invite an admin</h2>
      <label className="flex flex-col gap-2">
        <span className="text-[14px] font-bold">Email</span>
        <input value={contact} onChange={(e) => setContact(e.target.value)} className={inputCls} type="email" inputMode="email" placeholder="name@example.com" autoFocus autoComplete="off" />
      </label>
      <div className="flex flex-col gap-2">
        <span className="text-[14px] font-bold">Role</span>
        <div className="grid grid-cols-2 gap-2.5">
          <Option title="Content admin" sub="Chosen courses only" chosen={role === "content_admin"} onClick={() => setRole("content_admin")} />
          <Option title="Super admin" sub="Everything" chosen={role === "super_admin"} onClick={() => setRole("super_admin")} />
        </div>
      </div>
      {role === "content_admin" && (
        <div className="flex flex-col gap-1">
          <span className="text-[14px] font-bold">What they look after</span>
          <div className="flex max-h-[240px] flex-col divide-y divide-line overflow-y-auto">
            {single.map((c) => <Check key={c.id} title={c.code} sub={c.institution} on={sel.includes(c.id)} onChange={() => setSel(toggle(sel, c.id))} />)}
            {bodies?.bodies.filter((b) => b.status === "live").map((b) => {
              const n = b.stages.reduce((s, st) => s + st.papers.length, 0);
              return <Check key={b.id} title={`${b.shortCode}, all levels`} sub={n ? `${n} papers` : undefined} on={stages.includes(b.shortCode)} onChange={() => setStages(toggle(stages, b.shortCode))} />;
            })}
          </div>
        </div>
      )}
      {err && <span className="text-[14px] font-semibold text-bad-text" role="alert">{err}</span>}
      <div className="flex items-center gap-2">
        <Button size="md" className="h-12" loading={busy} working="Sending" disabled={!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(contact.trim()) || none} onClick={send}>Send invite</Button>
        <Button kind="quiet" size="md" className="h-12" onClick={onClose}>Cancel</Button>
      </div>
    </Dialog>
  );
}
