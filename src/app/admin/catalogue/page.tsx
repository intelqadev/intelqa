"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { api } from "@/lib/api";
import { Gate } from "@/components/gate";
import { Cell, ErrorLine, Field, Filters, Header, Hero, LoadError, Page, Panel, Row, Status, Table, TableSkeleton, errText, inputCls } from "@/components/admin/kit";
import { kindOf, useBodies, useCatalogue, type Body, type Inst } from "@/components/admin/catalogue-bits";
import { Banner, Dialog, Skeleton, Tag, useToast } from "@/components/ui/kit";
import { Button, ButtonLink } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";

type Tab = "universities" | "bodies" | "jamb";

export default function CataloguePage() {
  return (
    <Gate need="super">
      <Suspense>
        <Catalogue />
      </Suspense>
    </Gate>
  );
}

/** K41 universities, K43 exam bodies, and the JAMB subjects. */
function Catalogue() {
  const raw = useSearchParams().get("tab");
  const tab: Tab = raw === "bodies" || raw === "jamb" ? raw : "universities";
  const router = useRouter();
  const cat = useCatalogue();
  const bodies = useBodies();
  const [add, setAdd] = useState<null | { kind: "university" | "professional" | "jamb"; name?: string }>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const toast = useToast();

  async function open(id: string, label: string) {
    setBusy(id);
    setErr(null);
    try {
      await api(`/admin/institutions/${id}`, { method: "PATCH", body: { status: "live" } });
      toast.show(`${label} is open`, "Everyone on its waitlist is emailed.");
      cat.reload();
      bodies.reload();
    } catch (e) {
      setErr(errText(e));
    } finally {
      setBusy(null);
    }
  }

  const unis = cat.data?.institutions.filter((i) => kindOf(i) === "university") ?? [];
  const jamb = cat.data?.institutions.find((i) => kindOf(i) === "jamb");
  const requests = (cat.data?.requests ?? []).filter((r) => !unis.some((u) => u.name.toLowerCase() === r.name.toLowerCase()));
  const action =
    tab === "universities" ? (
      <Button size="md" className="h-12" icon="plus" onClick={() => setAdd({ kind: "university" })}>Add a school</Button>
    ) : tab === "bodies" ? (
      <Button size="md" className="h-12" icon="plus" onClick={() => setAdd({ kind: "professional" })}>Add an exam body</Button>
    ) : jamb ? (
      <ButtonLink href={`/admin/catalogue/school?id=${jamb.id}&add=1`} size="md" className="h-12" icon="plus">Add a subject</ButtonLink>
    ) : null;

  return (
    <>
      <Header title="Catalogue">{action}</Header>
      <Page>
        <Filters
          value={tab}
          onChange={(t) => router.replace(t === "universities" ? "/admin/catalogue" : `/admin/catalogue?tab=${t}`)}
          options={[{ value: "universities", label: "Universities" }, { value: "bodies", label: "Exam bodies" }, { value: "jamb", label: "JAMB" }]}
        />
        {err && <ErrorLine>{err}</ErrorLine>}
        {tab === "bodies" ? (
          <Bodies q={bodies} busy={busy} onOpen={open} onAdd={() => setAdd({ kind: "professional" })} />
        ) : cat.error && !cat.data ? (
          <LoadError onRetry={cat.reload} />
        ) : !cat.data ? (
          <TableSkeleton rows={3} />
        ) : tab === "universities" ? (
          !unis.length && !requests.length ? (
            <Hero glyph="home2" title="Add your first school" action={<Button size="md" className="h-12" onClick={() => setAdd({ kind: "university" })}>Add a school</Button>}>
              Schools start as drafts. Open one to students when its first papers are live.
            </Hero>
          ) : (
            <>
              <Table cols={[{ label: "School" }, { label: "Code" }, { label: "Faculties", align: "right" }, { label: "Courses", align: "right" }, { label: "Waitlist", align: "right" }, { label: "Status" }, { label: <span className="sr-only">Action</span> }]} minWidth={840}>
                {unis.map((i) => (
                  <Row key={i.id} href={`/admin/catalogue/school?id=${i.id}`} label={`Open ${i.name}`}>
                    <Cell strong>{i.name}</Cell>
                    <Cell>{i.shortCode}</Cell>
                    <Cell align="right">{i.faculties.length}</Cell>
                    <Cell align="right">{i.courses.length}</Cell>
                    <Cell align="right">{i.waitlist ? i.waitlist.toLocaleString() : "–"}</Cell>
                    <Cell><Status s={i.status === "live" ? "live" : "draft"} /></Cell>
                    <Cell align="right">
                      {i.status === "live" ? (
                        <span className="text-[14px] font-bold">Open</span>
                      ) : (
                        <Button kind="quiet" size="sm" className="h-11" loading={busy === i.id} onClick={(e) => { e.stopPropagation(); open(i.id, i.shortCode); }}>Open {i.shortCode} to students</Button>
                      )}
                    </Cell>
                  </Row>
                ))}
                {requests.map((r) => (
                  <Row key={r.name}>
                    <Cell strong>{r.name}</Cell>
                    <Cell muted>–</Cell>
                    <Cell align="right">0</Cell>
                    <Cell align="right">0</Cell>
                    <Cell align="right">{r.count.toLocaleString()}</Cell>
                    <Cell><Tag tone="warn">Requested</Tag></Cell>
                    <Cell align="right"><Button kind="quiet" size="sm" className="h-11" onClick={() => setAdd({ kind: "university", name: r.name })}>Add</Button></Cell>
                  </Row>
                ))}
              </Table>
              <Banner icon="bell">When you open a school, everyone on its waitlist is emailed.</Banner>
            </>
          )
        ) : !jamb ? (
          <Hero glyph="book" title="JAMB isn't set up yet" action={<Button size="md" className="h-12" onClick={() => setAdd({ kind: "jamb" })}>Add JAMB</Button>}>
            JAMB is one institution. Its subjects are courses, with Use of English marked compulsory.
          </Hero>
        ) : (
          <JambSubjects jamb={jamb} busy={busy} onOpen={open} />
        )}
      </Page>
      {add && (
        <AddInstitution
          kind={add.kind}
          name={add.name}
          onClose={() => setAdd(null)}
          onDone={(label) => { setAdd(null); toast.show(`${label} added`, "It stays a draft until you open it."); cat.reload(); bodies.reload(); }}
        />
      )}
      {toast.node}
    </>
  );
}

function JambSubjects({ jamb, busy, onOpen }: { jamb: Inst; busy: string | null; onOpen: (id: string, label: string) => void }) {
  return (
    <>
      {jamb.status !== "live" && (
        <Banner tone="warn" icon="report" title="JAMB is a draft" action={<Button size="sm" loading={busy === jamb.id} onClick={() => onOpen(jamb.id, "JAMB")}>Open to students</Button>}>
          Students can&apos;t pick JAMB until you open it.
        </Banner>
      )}
      {!jamb.courses.length ? (
        <Hero glyph="book" title="No subjects yet" action={<ButtonLink href={`/admin/catalogue/school?id=${jamb.id}&add=1`} size="md" className="h-12">Add a subject</ButtonLink>}>
          Add the UTME subjects. Mark Use of English as compulsory.
        </Hero>
      ) : (
        <Table cols={[{ label: "Subject" }, { label: "Code" }, { label: "Papers", align: "right" }, { label: "Questions", align: "right" }, { label: "Students", align: "right" }, { label: "Status" }]}>
          {jamb.courses.map((c) => (
            <Row key={c.id} href={`/admin/catalogue/course?id=${c.id}`} label={`Open ${c.title}`}>
              <Cell strong>{c.title}{c.compulsory ? <span className="ml-2 text-[13px] font-normal text-ink2">Compulsory</span> : null}</Cell>
              <Cell>{c.code}</Cell>
              <Cell align="right">{c.papers}</Cell>
              <Cell align="right">{c.questions.toLocaleString()}</Cell>
              <Cell align="right">{c.students.toLocaleString()}</Cell>
              <Cell><Status s={c.status === "live" ? "live" : "draft"} /></Cell>
            </Row>
          ))}
        </Table>
      )}
    </>
  );
}

function Bodies({ q, busy, onOpen, onAdd }: { q: ReturnType<typeof useBodies>; busy: string | null; onOpen: (id: string, label: string) => void; onAdd: () => void }) {
  if (q.error && !q.data) return <LoadError onRetry={q.reload}>The exam bodies did not load. Try again in a moment.</LoadError>;
  if (!q.data) return <div className="grid gap-5 lg:grid-cols-2"><Skeleton className="h-[300px] rounded-[20px]" /><Skeleton className="h-[300px] rounded-[20px]" /></div>;
  const live = q.data.bodies.filter((b) => b.status === "live");
  const soon = q.data.bodies.filter((b) => b.status !== "live");
  if (!q.data.bodies.length) {
    return (
      <Hero glyph="award" title="Add your first exam body" action={<Button size="md" className="h-12" onClick={onAdd}>Add an exam body</Button>}>
        ICAN, CIPM and others. Each has stages, papers and exam diets.
      </Hero>
    );
  }
  const left = live.filter((_, i) => i % 2 === 0);
  const right = live.filter((_, i) => i % 2 === 1);
  const card = (b: Body) => <BodyCard key={b.id} b={b} />;
  const soonCard = !!soon.length && (
    <Panel title="Coming soon">
      <ul className="flex flex-col">
        {soon.map((b) => (
          <li key={b.id} className="flex items-center gap-3 border-b border-line py-3 last:border-b-0">
            <Link href={`/admin/catalogue/body?id=${b.id}`} className="flex min-w-0 flex-1 flex-col hover:underline">
              <strong className="text-[16px]">{b.shortCode}</strong>
              <span className="text-[14px] text-ink2">{b.waitlist.toLocaleString()} on the waitlist</span>
            </Link>
            <Button kind="quiet" size="sm" className="h-11" loading={busy === b.id} onClick={() => onOpen(b.id, b.shortCode)}>Open</Button>
          </li>
        ))}
      </ul>
    </Panel>
  );
  return (
    <div className="grid items-start gap-5 lg:grid-cols-2 lg:gap-6">
      <div className="flex flex-col gap-5">{left.map(card)}{!right.length && soonCard}</div>
      {!!right.length && <div className="flex flex-col gap-5">{right.map(card)}{soonCard}</div>}
    </div>
  );
}

function BodyCard({ b }: { b: Body }) {
  return (
    <Panel title={<span className="flex flex-col items-start gap-2">{b.shortCode}<Status s="live" /></span>}>
      <ul className="flex flex-col">
        {b.stages.map((s) => {
          const names = s.papers.map((p) => p.title);
          const shown = names.length > 4 ? `${names.slice(0, 2).join(", ")} and ${names.length - 2} more` : names.join(", ");
          return (
            <li key={s.name} className="flex items-center gap-4 border-b border-line py-3 last:border-b-0">
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <strong className="text-[16px]">{s.name}</strong>
                {shown && <span className="text-[14px] text-ink2">{shown}</span>}
              </span>
              {!!s.papers.length && <strong className="flex-none text-[16px]">{s.papers.length} paper{s.papers.length === 1 ? "" : "s"}</strong>}
            </li>
          );
        })}
        {!b.stages.length && <li className="py-2 text-[15px] text-ink2">No papers yet.</li>}
      </ul>
      <ButtonLink href={`/admin/catalogue/body?id=${b.id}`} kind="secondary" full size="md" className="h-12">Edit papers and diets</ButtonLink>
    </Panel>
  );
}

function AddInstitution({ kind, name: initial, onClose, onDone }: { kind: "university" | "professional" | "jamb"; name?: string; onClose: () => void; onDone: (label: string) => void }) {
  const [name, setName] = useState(initial ?? (kind === "jamb" ? "JAMB (UTME)" : ""));
  const [code, setCode] = useState(kind === "jamb" ? "JAMB" : "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const title = kind === "university" ? "Add a school" : kind === "professional" ? "Add an exam body" : "Add JAMB";

  async function save() {
    setBusy(true);
    setErr(null);
    try {
      await api("/admin/institutions", { method: "POST", body: { name: name.trim(), shortCode: code.trim().toUpperCase(), kind } });
      onDone(code.trim().toUpperCase() || name.trim());
    } catch (e) {
      setErr(errText(e));
      setBusy(false);
    }
  }

  return (
    <Dialog open onClose={onClose} label={title}>
      <h2 className="font-display text-[26px] leading-tight font-extrabold tracking-[-0.02em]">{title}</h2>
      <Field label="Name"><input value={name} onChange={(e) => setName(e.target.value)} placeholder={kind === "professional" ? "Chartered Institute of Bankers of Nigeria" : "University of Lagos"} className={inputCls} autoFocus /></Field>
      <Field label="Short code" hint={kind === "professional" ? "CIBN, ANAN" : "UNILAG, UI, OAU"}><input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} maxLength={12} className={inputCls} /></Field>
      <p className="flex items-start gap-2 text-[14px] text-ink2"><Icon name="info" size={16} />Saved as a draft. Students see it as &ldquo;Coming soon&rdquo; and can join the waitlist.</p>
      {err && <span className="text-[14px] font-semibold text-bad-text" role="alert">{err}</span>}
      <div className="flex items-center gap-2">
        <Button size="md" className="h-12" loading={busy} working="Adding" disabled={name.trim().length < 3 || code.trim().length < 2} onClick={save}>Add</Button>
        <Button kind="quiet" size="md" className="h-12" onClick={onClose}>Cancel</Button>
      </div>
    </Dialog>
  );
}
