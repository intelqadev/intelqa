"use client";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { api } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { Gate } from "@/components/gate";
import { ErrorLine, Field, Header, Hero, LoadError, Page, Panel, Select, errText, inputCls } from "@/components/admin/kit";
import { kindOf, useCatalogue, type Course, type Inst, type Topic } from "@/components/admin/catalogue-bits";
import { Dialog, Skeleton, useToast } from "@/components/ui/kit";
import { Button } from "@/components/ui/button";
import { Check } from "@/components/ui/form";

export default function CoursePage() {
  return (
    <Gate need="super">
      <Suspense>
        <CourseLoader />
      </Suspense>
    </Gate>
  );
}

function CourseLoader() {
  const id = useSearchParams().get("id");
  const cat = useCatalogue();
  const inst = cat.data?.institutions.find((i) => i.courses.some((c) => c.id === id));
  const course = inst?.courses.find((c) => c.id === id);
  if (!inst || !course) {
    return (
      <>
        <Header back={{ href: "/admin/catalogue", label: "Catalogue" }} title={cat.data ? "Course" : <Skeleton className="h-9 w-40" />} />
        <Page>
          {cat.error && !cat.data ? (
            <LoadError onRetry={cat.reload} />
          ) : !cat.data ? (
            <div className="grid gap-5 lg:grid-cols-2"><Skeleton className="h-[300px] rounded-[20px]" /><Skeleton className="h-[300px] rounded-[20px]" /></div>
          ) : (
            <Hero glyph="book" title="We couldn't find this course">It may have been deleted. Go back to the catalogue and open it again.</Hero>
          )}
        </Page>
      </>
    );
  }
  return <CourseEditor key={course.id} inst={inst} course={course} onChanged={cat.reload} />;
}

/** K42: the course's format, who takes it, and its topics (with the delete dialog and "Changes saved"). */
function CourseEditor({ inst, course, onChanged }: { inst: Inst; course: Course; onChanged: () => void }) {
  const topics = useApi<{ topics: Topic[] }>(`/catalog/courses/${course.id}/topics`);
  const [code, setCode] = useState(course.code);
  const [title, setTitle] = useState(course.title);
  const [options, setOptions] = useState(String(course.optionCount));
  const [neg, setNeg] = useState(String(course.negativeMark));
  const [count, setCount] = useState(course.questionCount != null ? String(course.questionCount) : "");
  const [minutes, setMinutes] = useState(course.timeLimitMin != null ? String(course.timeLimitMin) : "");
  const [depts, setDepts] = useState(course.departmentIds);
  const [pickDepts, setPickDepts] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [newTopic, setNewTopic] = useState("");
  const [renaming, setRenaming] = useState<string | null>(null);
  const [renameTo, setRenameTo] = useState("");
  const [del, setDel] = useState<Topic | null>(null);
  const toast = useToast();
  const allDepts = inst.faculties.flatMap((f) => f.departments);
  const university = kindOf(inst) === "university";
  // The two newer format fields only show when the server knows them.
  const hasFormatExtras = course.questionCount !== undefined || course.timeLimitMin !== undefined;
  const dirty =
    code.trim() !== course.code ||
    title.trim() !== course.title ||
    Number(options) !== course.optionCount ||
    Number(neg) !== course.negativeMark ||
    depts.join() !== course.departmentIds.join() ||
    (hasFormatExtras && (count !== String(course.questionCount ?? "") || minutes !== String(course.timeLimitMin ?? "")));

  async function run(key: string, fn: () => Promise<unknown>, ok?: string) {
    setBusy(key);
    setErr(null);
    try {
      await fn();
      if (ok) toast.show(ok);
      return true;
    } catch (e) {
      setErr(errText(e));
      return false;
    } finally {
      setBusy(null);
    }
  }

  const save = () =>
    run(
      "save",
      async () => {
        await api(`/admin/courses/${course.id}`, {
          method: "PATCH",
          body: {
            code: code.trim(),
            title: title.trim(),
            optionCount: Number(options),
            negativeMark: Number(neg),
            departmentIds: depts,
            ...(hasFormatExtras ? { questionCount: count ? Number(count) : null, timeLimitMin: minutes ? Number(minutes) : null } : {}),
          },
        });
        onChanged();
      },
      "Changes saved",
    );

  const setStatus = (status: "live" | "draft") =>
    run(
      "status",
      async () => {
        await api(`/admin/catalogue/courses/${course.id}`, { method: "PATCH", body: { status } });
        onChanged();
      },
      status === "draft" ? `${course.code} is a draft again` : `${course.code} is open to students`,
    );

  const topicList = topics.data?.topics ?? [];

  return (
    <>
      <Header back={{ href: kindOf(inst) === "professional" ? `/admin/catalogue/body?id=${inst.id}` : `/admin/catalogue/school?id=${inst.id}`, label: `Catalogue, ${inst.name}` }} title={course.code} sub={course.title}>
        {course.status === "live" ? (
          <Button kind="secondary" size="md" className="h-12" loading={busy === "status"} onClick={() => setStatus("draft")}>Set back to draft</Button>
        ) : (
          <Button kind="secondary" size="md" className="h-12" loading={busy === "status"} onClick={() => setStatus("live")}>Open to students</Button>
        )}
        <Button size="md" className="h-12" loading={busy === "save"} working="Saving" disabled={!dirty || !code.trim() || title.trim().length < 3} onClick={save}>Save</Button>
      </Header>
      <Page>
        {err && <ErrorLine>{err}</ErrorLine>}
        <div className="grid items-start gap-5 lg:grid-cols-2 lg:gap-6">
          <div className="flex min-w-0 flex-col gap-5">
            <Panel title="Course">
              <div className="grid grid-cols-2 gap-3">
                <Field label="Code"><input value={code} onChange={(e) => setCode(e.target.value)} className={inputCls} /></Field>
                <Field label="Title"><input value={title} onChange={(e) => setTitle(e.target.value)} className={inputCls} /></Field>
                <Field label="Options">
                  <Select value={options} onChange={(e) => setOptions(e.target.value)}>
                    <option value="4">A to D</option>
                    <option value="5">A to E</option>
                  </Select>
                </Field>
                <Field label="Wrong answer">
                  <Select value={neg} onChange={(e) => setNeg(e.target.value)}>
                    <option value="0">No penalty</option>
                    <option value="0.25">Lose 0.25</option>
                    <option value="0.5">Lose 0.5</option>
                    <option value="1">Lose 1</option>
                  </Select>
                </Field>
                {hasFormatExtras && (
                  <>
                    <Field label="Questions"><input inputMode="numeric" value={count} onChange={(e) => setCount(e.target.value.replace(/\D/g, ""))} className={inputCls} /></Field>
                    <Field label="Minutes"><input inputMode="numeric" value={minutes} onChange={(e) => setMinutes(e.target.value.replace(/\D/g, ""))} className={inputCls} /></Field>
                  </>
                )}
              </div>
              <p className="text-[14px] text-ink2">A new format applies to papers you upload from now on.</p>
            </Panel>
            {university && (
              <Panel title="Taken by">
                {depts.length ? (
                  <div className="flex flex-wrap gap-2">
                    {depts.map((d) => <span key={d} className="rounded-[8px] bg-raised px-2.5 py-1.5 text-[14px] font-bold">{allDepts.find((x) => x.id === d)?.name ?? "Department"}</span>)}
                  </div>
                ) : (
                  <p className="text-[15px] text-ink2">No departments yet. Students in these departments get the course ticked during setup.</p>
                )}
                <Button kind="secondary" full size="md" className="h-12" icon="plus" disabled={!allDepts.length} onClick={() => setPickDepts(true)}>Add departments</Button>
              </Panel>
            )}
          </div>

          <Panel title="Topics">
            {topics.error && !topics.data ? (
              <ErrorLine onRetry={topics.reload}>The topics did not load.</ErrorLine>
            ) : !topics.data ? (
              <div className="flex flex-col gap-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-12 w-full" />)}</div>
            ) : (
              <ul className="flex flex-col">
                {topicList.map((t) => (
                  <li key={t.id} className="flex min-h-[64px] items-center gap-2 border-b border-line py-2 last:border-b-0">
                    {renaming === t.id ? (
                      <form
                        className="flex flex-1 items-center gap-2"
                        onSubmit={async (e) => {
                          e.preventDefault();
                          if (await run(`r${t.id}`, () => api(`/admin/topics/${t.id}`, { method: "PATCH", body: { name: renameTo.trim() } }), "Changes saved")) {
                            setRenaming(null);
                            topics.reload();
                          }
                        }}
                      >
                        <input value={renameTo} onChange={(e) => setRenameTo(e.target.value)} className={`${inputCls} h-11`} autoFocus aria-label={`New name for ${t.name}`} />
                        <Button type="submit" size="sm" className="h-11" loading={busy === `r${t.id}`} disabled={renameTo.trim().length < 2}>Save</Button>
                        <Button kind="quiet" size="sm" className="h-11" onClick={() => setRenaming(null)}>Cancel</Button>
                      </form>
                    ) : (
                      <>
                        <span className="flex min-w-0 flex-1 flex-col">
                          <strong className="text-[16px]">{t.name}</strong>
                          {t.questions != null && <span className="text-[14px] text-ink2">{t.questions} question{t.questions === 1 ? "" : "s"}</span>}
                        </span>
                        <button type="button" onClick={() => { setRenaming(t.id); setRenameTo(t.name); }} className="h-11 rounded-[10px] px-2 text-[14px] font-bold hover:bg-raised" aria-label={`Rename ${t.name}`}>Rename</button>
                        <button type="button" onClick={() => setDel(t)} className="h-11 rounded-[10px] px-2 text-[14px] font-bold text-bad-text hover:bg-bad-tint" aria-label={`Delete ${t.name}`}>Delete</button>
                      </>
                    )}
                  </li>
                ))}
                {!topicList.length && !adding && <li className="py-2 text-[15px] text-ink2">No topics yet. Topics drive tagging, topic practice and the breakdown on results.</li>}
              </ul>
            )}
            {adding ? (
              <form
                className="flex items-center gap-2"
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (await run("add", () => api(`/admin/courses/${course.id}/topics`, { method: "POST", body: { name: newTopic.trim() } }), "Topic added")) {
                    setNewTopic("");
                    setAdding(false);
                    topics.reload();
                  }
                }}
              >
                <input value={newTopic} onChange={(e) => setNewTopic(e.target.value)} placeholder="Topic name" className={`${inputCls} h-11`} autoFocus aria-label="New topic" />
                <Button type="submit" size="sm" className="h-11" loading={busy === "add"} disabled={newTopic.trim().length < 2}>Add</Button>
                <Button kind="quiet" size="sm" className="h-11" onClick={() => setAdding(false)}>Cancel</Button>
              </form>
            ) : (
              <Button kind="secondary" full size="md" className="h-12" icon="plus" disabled={!topics.data} onClick={() => setAdding(true)}>Add a topic</Button>
            )}
          </Panel>
        </div>
      </Page>

      <Dialog open={!!del} onClose={() => setDel(null)} label="Delete topic">
        <h2 className="font-display text-[26px] leading-tight font-extrabold tracking-[-0.02em]">Delete {del?.name}?</h2>
        <p className="text-[16px] leading-relaxed">
          {del?.questions != null ? `${del.questions} question${del.questions === 1 ? " uses" : "s use"} this topic. They stay` : "Questions that use this topic stay"} in the bank with no topic, and drop out of topic practice until you give them one. You cannot undo this.
        </p>
        <div className="flex items-center gap-2">
          <Button
            kind="danger"
            size="md"
            className="h-12"
            loading={busy === "del"}
            working="Deleting"
            onClick={async () => {
              const t = del!;
              if (await run("del", () => api(`/admin/topics/${t.id}`, { method: "DELETE" }), `${t.name} deleted`)) {
                setDel(null);
                topics.reload();
              }
            }}
          >
            Delete topic
          </Button>
          <Button kind="quiet" size="md" className="h-12" onClick={() => setDel(null)}>Keep it</Button>
        </div>
      </Dialog>

      <Dialog open={pickDepts} onClose={() => setPickDepts(false)} label="Taken by">
        <h2 className="font-display text-[26px] leading-tight font-extrabold tracking-[-0.02em]">Taken by</h2>
        <div className="flex max-h-[50dvh] flex-col divide-y divide-line overflow-y-auto">
          {inst.faculties.flatMap((f) => f.departments.map((d) => (
            <Check key={d.id} title={d.name} sub={f.name} on={depts.includes(d.id)} onChange={(on) => setDepts(on ? [...depts, d.id] : depts.filter((x) => x !== d.id))} />
          )))}
        </div>
        <p className="text-[14px] text-ink2">Press Save to keep the change.</p>
        <Button size="md" className="h-12 self-start" onClick={() => setPickDepts(false)}>Done</Button>
      </Dialog>
      {toast.node}
    </>
  );
}
