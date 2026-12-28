"use client";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { api } from "@/lib/api";
import { Gate } from "@/components/gate";
import { Cell, ErrorLine, Field, Header, Hero, LoadError, Option, Page, Panel, Row, Select, Status, Table, TableSkeleton, errText, inputCls } from "@/components/admin/kit";
import { FORMAT, kindOf, useCatalogue, type Inst } from "@/components/admin/catalogue-bits";
import { Dialog, useToast } from "@/components/ui/kit";
import { Button } from "@/components/ui/button";
import { Check } from "@/components/ui/form";

export default function SchoolPage() {
  return (
    <Gate need="super">
      <Suspense>
        <School />
      </Suspense>
    </Gate>
  );
}

/** One school (or JAMB): its courses, faculties and departments. */
function School() {
  const q = useSearchParams();
  const id = q.get("id");
  const cat = useCatalogue();
  const [dialog, setDialog] = useState<null | "faculty" | "department" | "course">(q.get("add") ? "course" : null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const toast = useToast();
  const inst = cat.data?.institutions.find((i) => i.id === id);
  const back = { href: inst && kindOf(inst) === "jamb" ? "/admin/catalogue?tab=jamb" : "/admin/catalogue", label: "Catalogue" };
  const jamb = inst ? kindOf(inst) === "jamb" : false;

  async function setStatus(status: "live" | "draft") {
    if (!inst) return;
    setBusy(true);
    setErr(null);
    try {
      await api(`/admin/institutions/${inst.id}`, { method: "PATCH", body: { status } });
      toast.show(status === "live" ? `${inst.shortCode} is open` : `${inst.shortCode} is a draft again`, status === "live" ? "Everyone on its waitlist is emailed." : undefined);
      cat.reload();
    } catch (e) {
      setErr(errText(e));
    } finally {
      setBusy(false);
    }
  }

  if (!inst) {
    return (
      <>
        <Header back={back} title="School" />
        <Page>
          {cat.error && !cat.data ? <LoadError onRetry={cat.reload} /> : !cat.data ? <TableSkeleton /> : <Hero glyph="home2" title="We couldn't find this school">It may have been renamed. Go back to the catalogue and open it again.</Hero>}
        </Page>
      </>
    );
  }

  return (
    <>
      <Header back={back} title={inst.name} sub={`${inst.shortCode}. ${inst.courses.length} ${jamb ? "subject" : "course"}${inst.courses.length === 1 ? "" : "s"}.`}>
        {inst.status === "live" ? (
          <Button kind="secondary" size="md" className="h-12" loading={busy} onClick={() => setStatus("draft")}>Set back to draft</Button>
        ) : (
          <Button kind="secondary" size="md" className="h-12" loading={busy} onClick={() => setStatus("live")}>Open {inst.shortCode} to students</Button>
        )}
        <Button size="md" className="h-12" icon="plus" onClick={() => setDialog("course")}>{jamb ? "Add a subject" : "Add a course"}</Button>
      </Header>
      <Page>
        {err && <ErrorLine>{err}</ErrorLine>}
        {!inst.courses.length ? (
          <Hero glyph="book" title={jamb ? "No subjects yet" : "No courses yet"} action={<Button size="md" className="h-12" onClick={() => setDialog("course")}>{jamb ? "Add a subject" : "Add a course"}</Button>}>
            Courses start as drafts. Students see one once its first paper is published.
          </Hero>
        ) : (
          <Table cols={[{ label: jamb ? "Subject" : "Course" }, { label: "Title" }, { label: "Format" }, { label: "Papers", align: "right" }, { label: "Questions", align: "right" }, { label: "Status" }]} minWidth={760}>
            {inst.courses.map((c) => (
              <Row key={c.id} href={`/admin/catalogue/course?id=${c.id}`} label={`Open ${c.code}`}>
                <Cell strong>{c.code}</Cell>
                <Cell>{c.title}{c.compulsory ? <span className="ml-2 text-[13px] text-ink2">Compulsory</span> : null}</Cell>
                <Cell>{FORMAT(c)}</Cell>
                <Cell align="right">{c.papers}</Cell>
                <Cell align="right">{c.questions.toLocaleString()}</Cell>
                <Cell><Status s={c.status === "live" ? "live" : "draft"} /></Cell>
              </Row>
            ))}
          </Table>
        )}
        {!jamb && (
          <Panel
            title="Faculties and departments"
            action={
              <span className="flex gap-1">
                <Button kind="quiet" size="sm" className="h-11" icon="plus" onClick={() => setDialog("faculty")}>Faculty</Button>
                <Button kind="quiet" size="sm" className="h-11" icon="plus" disabled={!inst.faculties.length} onClick={() => setDialog("department")}>Department</Button>
              </span>
            }
          >
            {!inst.faculties.length ? (
              <p className="text-[15px] text-ink2">No faculties yet. Students pick their department during setup, so add them before opening the school.</p>
            ) : (
              <ul className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
                {inst.faculties.map((f) => (
                  <li key={f.id} className="flex flex-col gap-1">
                    <strong className="text-[15px]">{f.name}</strong>
                    <span className="text-[14px] text-ink2">{f.departments.map((d) => d.name).join(", ") || "No departments yet"}</span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        )}
      </Page>
      {dialog && <AddDialog kind={dialog} inst={inst} jamb={jamb} onClose={() => setDialog(null)} onDone={(msg) => { setDialog(null); toast.show(msg); cat.reload(); }} />}
      {toast.node}
    </>
  );
}

function AddDialog({ kind, inst, jamb, onClose, onDone }: { kind: "faculty" | "department" | "course"; inst: Inst; jamb: boolean; onClose: () => void; onDone: (msg: string) => void }) {
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [facultyId, setFacultyId] = useState(inst.faculties[0]?.id ?? "");
  const [depts, setDepts] = useState<string[]>([]);
  const [format, setFormat] = useState<"ad" | "ae">("ad");
  const [compulsory, setCompulsory] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const allDepts = inst.faculties.flatMap((f) => f.departments);
  const title = kind === "course" ? (jamb ? "Add a subject" : "Add a course") : kind === "faculty" ? "Add a faculty" : "Add a department";

  async function save() {
    setBusy(true);
    setErr(null);
    try {
      if (kind === "faculty") await api("/admin/faculties", { method: "POST", body: { institutionId: inst.id, name: a.trim() } });
      if (kind === "department") await api("/admin/departments", { method: "POST", body: { facultyId, name: a.trim() } });
      if (kind === "course")
        await api("/admin/courses", {
          method: "POST",
          body: { institutionId: inst.id, code: a.trim(), title: b.trim(), departmentIds: depts, optionCount: format === "ae" ? 5 : 4, negativeMark: format === "ae" ? 0.25 : 0, ...(jamb ? { compulsory } : {}) },
        });
      onDone(kind === "course" ? `${a.trim().toUpperCase()} added` : `${a.trim()} added`);
    } catch (e) {
      setErr(errText(e));
      setBusy(false);
    }
  }

  return (
    <Dialog open onClose={onClose} label={title}>
      <h2 className="font-display text-[26px] leading-tight font-extrabold tracking-[-0.02em]">{title}</h2>
      {kind === "faculty" && <Field label="Faculty name"><input value={a} onChange={(e) => setA(e.target.value)} className={inputCls} autoFocus /></Field>}
      {kind === "department" && (
        <>
          <Field label="Faculty">
            <Select value={facultyId} onChange={(e) => setFacultyId(e.target.value)}>{inst.faculties.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</Select>
          </Field>
          <Field label="Department name"><input value={a} onChange={(e) => setA(e.target.value)} className={inputCls} autoFocus /></Field>
        </>
      )}
      {kind === "course" && (
        <>
          <div className="grid grid-cols-[1fr_1.6fr] gap-3">
            <Field label="Code"><input value={a} onChange={(e) => setA(e.target.value)} placeholder={jamb ? "ENG 001" : "STA 111"} className={inputCls} autoFocus /></Field>
            <Field label="Title"><input value={b} onChange={(e) => setB(e.target.value)} placeholder={jamb ? "Use of English" : "Descriptive Statistics"} className={inputCls} /></Field>
          </div>
          <div className="flex flex-col gap-2">
            <span className="text-[14px] font-bold">Format</span>
            <div className="grid grid-cols-2 gap-2.5">
              <Option title="A to D" sub="No penalty" chosen={format === "ad"} onClick={() => setFormat("ad")} />
              <Option title="A to E" sub="Lose 0.25" chosen={format === "ae"} onClick={() => setFormat("ae")} />
            </div>
          </div>
          {jamb ? (
            <Check title="Compulsory" sub="Every JAMB student takes it, like Use of English" on={compulsory} onChange={setCompulsory} />
          ) : (
            !!allDepts.length && (
              <div className="flex flex-col gap-1">
                <span className="text-[14px] font-bold">Taken by</span>
                <div className="flex max-h-[200px] flex-col divide-y divide-line overflow-y-auto">
                  {allDepts.map((d) => <Check key={d.id} title={d.name} on={depts.includes(d.id)} onChange={(on) => setDepts(on ? [...depts, d.id] : depts.filter((x) => x !== d.id))} />)}
                </div>
              </div>
            )
          )}
          <p className="text-[14px] text-ink2">Saved as a draft. Students won&apos;t see it until a paper is published.</p>
        </>
      )}
      {err && <span className="text-[14px] font-semibold text-bad-text" role="alert">{err}</span>}
      <div className="flex items-center gap-2">
        <Button size="md" className="h-12" loading={busy} working="Adding" disabled={a.trim().length < 2 || (kind === "course" && b.trim().length < 3)} onClick={save}>Add</Button>
        <Button kind="quiet" size="md" className="h-12" onClick={onClose}>Cancel</Button>
      </div>
    </Dialog>
  );
}
