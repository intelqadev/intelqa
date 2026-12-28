"use client";
import Link from "next/link";
import { useState } from "react";
import { useApi } from "@/lib/use-api";
import { Cell, Filters, Header, Hero, LoadError, Page, Panel, Row, Select, Stat, Stats, Table, useMyCourses } from "@/components/admin/kit";
import { Skeleton } from "@/components/ui/kit";
import { Icon } from "@/components/ui/icon";
import { LETTERS } from "@/shared/game";

type Analytics = {
  series: { week: string; active: number; sessions: number; avgScore: number | null }[];
  retention3Days: number;
  retentionTarget: number;
  tenPlusGain: number | null;
  signups: { name: string; status: string; students: number; requests: number }[];
  suspectKeys: { id: string; text: string; session: string | null; number: number | null; key: number; top: number; top_pct: number }[];
};

/** Up/down line under a tile, in words so it never relies on colour. */
function change(now: number | null | undefined, prev: number | null | undefined, unit: "" | "point") {
  if (now == null || prev == null) return null;
  const d = Math.round(now - prev);
  if (d === 0) return { note: "No change", tone: undefined };
  const n = Math.abs(d).toLocaleString();
  return { note: `${d > 0 ? "Up" : "Down"} ${n}${unit ? ` ${unit}${Math.abs(d) === 1 ? "" : "s"}` : ""}`, tone: d > 0 ? ("ok" as const) : ("bad" as const) };
}

/** Sky bars with the latest week in navy; the value shows on hover and in the label. */
function Bars({ data }: { data: { label: string; value: number }[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const top = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="flex flex-col gap-2">
      <div className="flex h-[150px] items-end gap-2 lg:gap-3" role="img" aria-label={`Active students: ${data.map((d) => `${d.label} ${d.value}`).join(", ")}`}>
        {data.map((d, i) => (
          <div key={i} className="relative flex h-full min-w-0 flex-1 flex-col justify-end" onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
            {hover === i && <span className="absolute left-1/2 z-10 -translate-x-1/2 rounded-md bg-chip px-1.5 py-0.5 text-[12px] font-bold whitespace-nowrap text-on-chip" style={{ bottom: `calc(${(d.value / top) * 100}% + 4px)` }}>{d.value.toLocaleString()}</span>}
            <div className={`w-full rounded-[8px] ${i === data.length - 1 ? "bg-navy dark:bg-white" : "bg-sky"}`} style={{ height: `${Math.max(d.value ? 4 : 0, (d.value / top) * 100)}%` }} />
          </div>
        ))}
      </div>
      <div className="flex gap-2 lg:gap-3" aria-hidden>{data.map((d, i) => <span key={i} className="min-w-0 flex-1 text-center text-[13px] text-ink2">{d.label}</span>)}</div>
    </div>
  );
}

/** Average score as a line on a 0–100 scale, the latest point in coral. */
function Line({ data }: { data: (number | null)[] }) {
  const pts = data.map((v, i) => ({ v, x: data.length < 2 ? 50 : (i / (data.length - 1)) * 96 + 2 })).filter((p) => p.v != null) as { v: number; x: number }[];
  const y = (v: number) => 100 - v;
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-[150px] w-full" role="img" aria-label={`Average score by week: ${data.map((v) => (v == null ? "none" : `${v}%`)).join(", ")}`}>
      {[25, 50, 75].map((g) => <line key={g} x1="0" x2="100" y1={g} y2={g} stroke="var(--line)" strokeWidth="1" vectorEffect="non-scaling-stroke" />)}
      {pts.length > 1 && <polyline points={pts.map((p) => `${p.x},${y(p.v)}`).join(" ")} fill="none" stroke="var(--ink)" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />}
      {pts.map((p, i) => (
        <circle key={i} cx={p.x} cy={y(p.v)} r={i === pts.length - 1 ? 1.6 : 1} fill={i === pts.length - 1 ? "var(--coral)" : "var(--ink)"} vectorEffect="non-scaling-stroke" />
      ))}
    </svg>
  );
}

/** K28: built to answer whether students come back. */
export default function AnalyticsPage() {
  const mine = useMyCourses();
  const [picked, setCourse] = useState("");
  const course = picked || mine.data?.courses[0]?.id || "";
  const [weeks, setWeeks] = useState("8");
  const { data, error, reload } = useApi<Analytics>(course ? `/admin/analytics?course=${course}&weeks=${weeks}` : null);
  const s = data?.series ?? [];
  const latest = s.at(-1);
  const prev = s.at(-2);
  const active = change(latest?.active, prev?.active, "");
  const tests = change(latest?.sessions, prev?.sessions, "");
  const avg = change(latest?.avgScore, prev?.avgScore, "point");
  const target = data?.retentionTarget ?? 40;

  return (
    <>
      <Header title="Analytics">
        {!!mine.data?.courses.length && (
          <Select value={course} onChange={(e) => setCourse(e.target.value)} aria-label="Course" className="w-[150px] [&_select]:h-12 [&_select]:font-bold">
            {mine.data.courses.map((c) => <option key={c.id} value={c.id}>{c.code}</option>)}
          </Select>
        )}
      </Header>
      <Page>
        <Filters value={weeks} onChange={setWeeks} options={[{ value: "4", label: "4 weeks" }, { value: "8", label: "8 weeks" }, { value: "16", label: "Semester" }]} />
        {mine.error && !mine.data ? (
          <LoadError onRetry={mine.reload} />
        ) : mine.data && !mine.data.courses.length ? (
          <Hero glyph="board" title="No courses yet">Once you have a course with published papers, how students use it shows here.</Hero>
        ) : error && !data ? (
          <LoadError onRetry={reload} />
        ) : !data ? (
          <>
            <Stats>{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[128px] rounded-[20px]" />)}</Stats>
            <div className="grid gap-5 lg:grid-cols-2"><Skeleton className="h-[280px] rounded-[20px]" /><Skeleton className="h-[280px] rounded-[20px]" /></div>
          </>
        ) : (
          <>
            <Stats>
              <Stat label="Active this week" value={(latest?.active ?? 0).toLocaleString()} note={active?.note} tone={active?.tone} />
              <Stat label="Tests" value={(latest?.sessions ?? 0).toLocaleString()} note={tests?.note} tone={tests?.tone} />
              <Stat label="Average score" value={latest?.avgScore != null ? `${latest.avgScore}%` : "–"} note={avg?.note} tone={avg?.tone} />
              <Stat label="Back 3 or more days" value={`${data.retention3Days}%`} note={`Target ${target}%`} tone={data.retention3Days >= target ? "ok" : "bad"} />
            </Stats>
            {!s.length ? (
              <Hero glyph="board" title="No tests in this period">Pick a longer period, or check back once students have practised this course.</Hero>
            ) : (
              <div className="grid items-start gap-5 lg:grid-cols-[1fr_1.1fr] lg:gap-6">
                <Panel title="Active students">
                  <Bars data={s.map((x, i) => ({ label: `W${i + 1}`, value: x.active }))} />
                </Panel>
                <Panel title="Average score, %">
                  <Line data={s.map((x) => x.avgScore)} />
                  {data.tenPlusGain != null && (
                    <div className="flex items-start gap-3 rounded-[14px] bg-raised px-4 py-3.5 text-[14px] leading-snug">
                      <Icon name="board" size={18} />
                      <span>Students with 10 or more tests {data.tenPlusGain >= 0 ? "improved" : "dropped"} by {Math.abs(data.tenPlusGain)} point{Math.abs(data.tenPlusGain) === 1 ? "" : "s"} on average.</span>
                    </div>
                  )}
                </Panel>
              </div>
            )}
            {!!data.signups.length && (
              <Panel title="Students by school">
                <Table cols={[{ label: "School" }, { label: "Students", align: "right" }, { label: "Asking for it", align: "right" }]} minWidth={480}>
                  {data.signups.map((x) => (
                    <Row key={x.name + x.status}>
                      <Cell strong>{x.name}</Cell>
                      <Cell align="right">{x.students ? x.students.toLocaleString() : "–"}</Cell>
                      <Cell align="right">{x.requests ? x.requests.toLocaleString() : "–"}</Cell>
                    </Row>
                  ))}
                </Table>
              </Panel>
            )}
            {!!data.suspectKeys.length && (
              <Panel title="Answers that may be wrong">
                <ul className="flex flex-col gap-2">
                  {data.suspectKeys.map((k) => (
                    <li key={k.id}>
                      <Link href={`/admin/bank/question?id=${k.id}`} className="flex items-start gap-3 rounded-[14px] bg-flag-tint px-4 py-3.5 text-[14px] leading-snug text-ink hover:brightness-[0.98]">
                        <span className="text-flag-text"><Icon name="report" size={18} /></span>
                        <span>
                          <strong className="text-flag-text">{k.session ?? ""}{k.number ? `, question ${k.number}` : ""}</strong>{" "}
                          {k.top_pct}% of students pick {LETTERS[k.top]}, but the key says {LETTERS[k.key]}.
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </Panel>
            )}
          </>
        )}
      </Page>
    </>
  );
}
