"use client";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { api } from "@/lib/api";
import { Gate } from "@/components/gate";
import { Cell, ErrorLine, Field, Header, Hero, LoadError, Page, Panel, Row, Status, Table, TableSkeleton, dayMonth, errText, inputCls } from "@/components/admin/kit";
import { useBodies, type Body } from "@/components/admin/catalogue-bits";
import { Dialog, useToast } from "@/components/ui/kit";
import { Button } from "@/components/ui/button";

export default function BodyPage() {
  return (
    <Gate need="super">
      <Suspense>
        <BodyLoader />
      </Suspense>
    </Gate>
  );
}

function BodyLoader() {
  const id = useSearchParams().get("id");
  const q = useBodies();
  const body = q.data?.bodies.find((b) => b.id === id);
  if (!body) {
    return (
      <>
        <Header back={{ href: "/admin/catalogue?tab=bodies", label: "Catalogue" }} title="Exam body" />
        <Page>
          {q.error && !q.data ? <LoadError onRetry={q.reload} /> : !q.data ? <TableSkeleton /> : <Hero glyph="award" title="We couldn't find this exam body">Go back to the catalogue and open it again.</Hero>}
        </Page>
      </>
    );
  }
  return <BodyEditor body={body} onChanged={q.reload} />;
}

/** Papers by stage and exam diets for one professional body (from K43 "Edit papers and diets"). */
function BodyEditor({ body, onChanged }: { body: Body; onChanged: () => void }) {
  const [dialog, setDialog] = useState<null | { kind: "paper"; stage: string } | { kind: "diet" }>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const toast = useToast();

  async function setStatus(status: "live" | "draft") {
    setBusy(true);
    setErr(null);
    try {
      await api(`/admin/institutions/${body.id}`, { method: "PATCH", body: { status } });
      toast.show(status === "live" ? `${body.shortCode} is open` : `${body.shortCode} is coming soon again`, status === "live" ? "Everyone on its waitlist is emailed." : undefined);
      onChanged();
    } catch (e) {
      setErr(errText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Header back={{ href: "/admin/catalogue?tab=bodies", label: "Catalogue" }} title={body.shortCode} sub={`${body.name}${body.status !== "live" ? `. Coming soon, ${body.waitlist.toLocaleString()} on the waitlist.` : "."}`}>
        <Button kind="secondary" size="md" className="h-12" loading={busy} onClick={() => setStatus(body.status === "live" ? "draft" : "live")}>{body.status === "live" ? "Set back to coming soon" : `Open ${body.shortCode} to students`}</Button>
        <Button size="md" className="h-12" icon="plus" onClick={() => setDialog({ kind: "paper", stage: body.stages[0]?.name ?? "" })}>Add a paper</Button>
      </Header>
      <Page>
        {err && <ErrorLine>{err}</ErrorLine>}
        <div className="grid items-start gap-5 lg:grid-cols-[1.5fr_1fr] lg:gap-6">
          <div className="flex min-w-0 flex-col gap-5">
            {!body.stages.length && (
              <Hero glyph="paper" title="No papers yet" action={<Button size="md" className="h-12" onClick={() => setDialog({ kind: "paper", stage: "" })}>Add a paper</Button>}>
                Add each paper under its stage, such as Foundation, Skills or Professional.
              </Hero>
            )}
            {body.stages.map((s) => (
              <Panel key={s.name} title={s.name} action={<Button kind="quiet" size="sm" className="h-11" icon="plus" onClick={() => setDialog({ kind: "paper", stage: s.name })}>Paper</Button>}>
                <Table cols={[{ label: "Paper" }, { label: "Code" }, { label: "Published", align: "right" }, { label: "Status" }]} minWidth={460}>
                  {s.papers.map((p) => (
                    <Row key={p.id} href={`/admin/catalogue/course?id=${p.id}`} label={`Open ${p.title}`}>
                      <Cell strong>{p.title}</Cell>
                      <Cell>{p.code}</Cell>
                      <Cell align="right">{p.papers ?? 0}</Cell>
                      <Cell><Status s={p.status === "live" ? "live" : "draft"} /></Cell>
                    </Row>
                  ))}
                </Table>
              </Panel>
            ))}
          </div>
          <Panel title="Diets" action={<Button kind="quiet" size="sm" className="h-11" icon="plus" onClick={() => setDialog({ kind: "diet" })}>Diet</Button>}>
            {!body.diets.length ? (
              <p className="text-[15px] text-ink2">No diets yet. Students pick one in setup to see how long they have, and each Premium plan runs to the end of one.</p>
            ) : (
              <ul className="flex flex-col">
                {body.diets.map((d) => (
                  <li key={d.id} className="flex flex-col border-b border-line py-3 last:border-b-0">
                    <strong className="text-[16px]">{d.name}</strong>
                    <span className="text-[14px] text-ink2">{dayMonth(d.startsOn)} to {dayMonth(d.endsOn)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </Page>
      {dialog?.kind === "paper" && <PaperDialog body={body} stage={dialog.stage} onClose={() => setDialog(null)} onDone={(m) => { setDialog(null); toast.show(m); onChanged(); }} />}
      {dialog?.kind === "diet" && <DietDialog body={body} onClose={() => setDialog(null)} onDone={(m) => { setDialog(null); toast.show(m); onChanged(); }} />}
      {toast.node}
    </>
  );
}

function PaperDialog({ body, stage: initial, onClose, onDone }: { body: Body; stage: string; onClose: () => void; onDone: (msg: string) => void }) {
  const [stage, setStage] = useState(initial);
  const [code, setCode] = useState("");
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const stages = body.stages.map((s) => s.name);

  async function save() {
    setBusy(true);
    setErr(null);
    try {
      await api("/admin/catalogue/courses", { method: "POST", body: { institutionId: body.id, code: code.trim().toUpperCase(), title: title.trim(), stage: stage.trim() } });
      onDone(`${title.trim()} added`);
    } catch (e) {
      setErr(errText(e));
      setBusy(false);
    }
  }

  return (
    <Dialog open onClose={onClose} label="Add a paper">
      <h2 className="font-display text-[26px] leading-tight font-extrabold tracking-[-0.02em]">Add a paper</h2>
      <Field label="Stage" hint={stages.length ? `Existing: ${stages.join(", ")}` : "For example, Foundation"}>
        <input value={stage} onChange={(e) => setStage(e.target.value)} list="stages" className={inputCls} />
      </Field>
      <datalist id="stages">{stages.map((s) => <option key={s} value={s} />)}</datalist>
      <div className="grid grid-cols-[1fr_2fr] gap-3">
        <Field label="Code"><input value={code} onChange={(e) => setCode(e.target.value)} placeholder="FA" className={inputCls} autoFocus /></Field>
        <Field label="Title"><input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Financial Accounting" className={inputCls} /></Field>
      </div>
      <p className="text-[14px] text-ink2">Saved as a draft. Students see it once its first paper is published.</p>
      {err && <span className="text-[14px] font-semibold text-bad-text" role="alert">{err}</span>}
      <div className="flex items-center gap-2">
        <Button size="md" className="h-12" loading={busy} working="Adding" disabled={!stage.trim() || !code.trim() || title.trim().length < 3} onClick={save}>Add</Button>
        <Button kind="quiet" size="md" className="h-12" onClick={onClose}>Cancel</Button>
      </div>
    </Dialog>
  );
}

function DietDialog({ body, onClose, onDone }: { body: Body; onClose: () => void; onDone: (msg: string) => void }) {
  const [name, setName] = useState("");
  const [startsOn, setStarts] = useState("");
  const [endsOn, setEnds] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const bad = !!startsOn && !!endsOn && endsOn < startsOn;

  async function save() {
    setBusy(true);
    setErr(null);
    try {
      await api(`/admin/catalogue/bodies/${body.id}/diets`, { method: "POST", body: { name: name.trim(), startsOn, endsOn } });
      onDone(`${name.trim()} added`);
    } catch (e) {
      setErr(errText(e));
      setBusy(false);
    }
  }

  return (
    <Dialog open onClose={onClose} label="Add a diet">
      <h2 className="font-display text-[26px] leading-tight font-extrabold tracking-[-0.02em]">Add a diet</h2>
      <Field label="Name"><input value={name} onChange={(e) => setName(e.target.value)} placeholder="May 2027 diet" className={inputCls} autoFocus /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="First exam day"><input type="date" value={startsOn} onChange={(e) => setStarts(e.target.value)} className={inputCls} /></Field>
        <Field label="Last exam day" error={bad ? "The last day comes after the first." : null}><input type="date" value={endsOn} onChange={(e) => setEnds(e.target.value)} aria-invalid={bad || undefined} className={inputCls} /></Field>
      </div>
      {err && <span className="text-[14px] font-semibold text-bad-text" role="alert">{err}</span>}
      <div className="flex items-center gap-2">
        <Button size="md" className="h-12" loading={busy} working="Adding" disabled={name.trim().length < 3 || !startsOn || !endsOn || bad} onClick={save}>Add</Button>
        <Button kind="quiet" size="md" className="h-12" onClick={onClose}>Cancel</Button>
      </div>
    </Dialog>
  );
}
