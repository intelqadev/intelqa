"use client";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { useApi } from "@/lib/use-api";
import { Action, Cell, Filters, Header, Hero, LoadError, Page, Row, Select, Status, Table, TableSkeleton, useMyCourses } from "@/components/admin/kit";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { MathText } from "@/components/ui/math-text";

type BankRow = { id: string; text: string; topic: string | null; difficulty: string; status: string; attempts: number; correctPct: number | null; years: number; yearsList?: string[] };
type S = "" | "approved" | "draft" | "unverified" | "hidden";

export default function BankPage() {
  return (
    <Suspense>
      <Bank />
    </Suspense>
  );
}

/** K13: every question in a course, searchable and filtered. */
function Bank() {
  const sp = useSearchParams();
  const { data: mine, error: mineErr, reload: reloadMine } = useMyCourses();
  const [picked, setCourse] = useState(sp.get("course") ?? "");
  const course = picked || mine?.courses[0]?.id || "";
  const [q, setQ] = useState("");
  const [debounced, setDebounced] = useState("");
  const [topic, setTopic] = useState("");
  const [year, setYear] = useState("");
  const [difficulty, setDifficulty] = useState("");
  const [status, setStatus] = useState<S>("");

  useEffect(() => {
    const t = setTimeout(() => setDebounced(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);

  const { data: topics } = useApi<{ topics: { id: string; name: string }[] }>(course ? `/catalog/courses/${course}/topics` : null);
  const params = new URLSearchParams({ course, ...(debounced && { q: debounced }), ...(topic && { topic }), ...(year && { year }), ...(difficulty && { difficulty }), ...(status && { status }) });
  const { data, error, reload } = useApi<{ total: number; questions: BankRow[] }>(course ? `/admin/questions?${params}` : null);
  const y = new Date().getFullYear();
  const filtered = !!(topic || year || difficulty || status || debounced);
  const clear = () => { setTopic(""); setYear(""); setDifficulty(""); setStatus(""); setQ(""); };

  return (
    <>
      <Header title="Question bank">
        <Action href={`/admin/bank/import${course ? `?course=${course}` : ""}`} kind="secondary">Import CSV</Action>
        <Action href={`/admin/bank/question?new=1&course=${course}`} icon="plus">Add a question</Action>
      </Header>
      <Page>
        {mineErr && !mine ? (
          <LoadError onRetry={reloadMine} />
        ) : mine && !mine.courses.length ? (
          <Hero glyph="list" title="No courses yet">A super admin gives you courses. Ask them to add you to one.</Hero>
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-2 lg:flex lg:flex-wrap">
              <label className="flex h-12 items-center gap-3 rounded-[14px] border-[1.5px] border-line bg-surface px-4 focus-within:border-ink sm:col-span-2 lg:w-[290px]">
                <Icon name="search" size={18} />
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search questions" aria-label="Search questions" className="min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-ink3" />
              </label>
              <Select value={course} onChange={(e) => { setCourse(e.target.value); setTopic(""); }} aria-label="Course" className="lg:w-[150px] [&_select]:h-12 [&_select]:font-bold">
                {mine?.courses.map((c) => <option key={c.id} value={c.id}>{c.code}</option>)}
              </Select>
              <Select value={topic} onChange={(e) => setTopic(e.target.value)} aria-label="Topic" className="lg:w-[180px] [&_select]:h-12 [&_select]:font-bold">
                <option value="">All topics</option>
                {topics?.topics.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </Select>
              <Select value={year} onChange={(e) => setYear(e.target.value)} aria-label="Year" className="lg:w-[160px] [&_select]:h-12 [&_select]:font-bold">
                <option value="">All years</option>
                {Array.from({ length: 10 }, (_, i) => `${y - i}/${y - i + 1}`).map((s) => <option key={s}>{s}</option>)}
              </Select>
              <Select value={difficulty} onChange={(e) => setDifficulty(e.target.value)} aria-label="Difficulty" className="lg:w-[170px] [&_select]:h-12 [&_select]:font-bold">
                <option value="">Any difficulty</option><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option>
              </Select>
            </div>
            <Filters<S>
              value={status}
              onChange={setStatus}
              options={[
                { value: "", label: "All" },
                { value: "approved", label: "Live" },
                { value: "draft", label: "Draft" },
                { value: "unverified", label: "Unverified" },
                { value: "hidden", label: "Hidden" },
              ]}
            />
            {error && !data ? (
              <LoadError onRetry={reload} />
            ) : !data ? (
              <TableSkeleton />
            ) : data.total === 0 ? (
              <Hero
                glyph="zoom"
                title={filtered ? "No questions match" : "This course has no questions yet"}
                action={filtered ? <Button size="md" className="h-12" onClick={clear}>Clear filters</Button> : <Action href="/admin/uploads/new">Upload a paper</Action>}
              >
                {filtered ? (debounced ? `Nothing contains "${debounced}". Check the spelling, or clear the filters.` : "One of the filters rules everything out.") : "Upload a past paper, import a CSV, or add a question by hand."}
              </Hero>
            ) : (
              <>
                <Table
                  cols={[{ label: "Question" }, { label: "Topic" }, { label: "Years" }, { label: "Difficulty" }, { label: "Right", align: "right" }, { label: "Status" }]}
                  minWidth={820}
                >
                  {data.questions.map((r) => {
                    const pc = r.correctPct;
                    return (
                      <Row key={r.id} href={`/admin/bank/question?id=${r.id}`}>
                        <Cell strong className="max-w-[380px]"><span className="line-clamp-2"><MathText text={r.text} /></span></Cell>
                        <Cell>{r.topic ?? "–"}</Cell>
                        <Cell>{r.yearsList?.length ? r.yearsList.join(", ") : `${r.years} year${r.years === 1 ? "" : "s"}`}</Cell>
                        <Cell className="capitalize">{r.difficulty}</Cell>
                        <Cell align="right" className={pc != null && pc < 30 ? "font-bold text-bad-text" : ""}>{pc == null ? "–" : `${pc}%`}</Cell>
                        <Cell><Status s={r.status === "approved" ? "live" : r.status} /></Cell>
                      </Row>
                    );
                  })}
                </Table>
                {data.total > data.questions.length && <p className="text-center text-[14px] text-ink3">Showing the newest {data.questions.length} of {data.total.toLocaleString()}. Narrow the filters to see others.</p>}
              </>
            )}
          </>
        )}
      </Page>
    </>
  );
}
