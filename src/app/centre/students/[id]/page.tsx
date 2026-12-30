"use client";
import { Suspense } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useApi } from "@/lib/use-api";
import { Skeleton } from "@/components/ui/kit";
import { Icon } from "@/components/ui/icon";
import { Button } from "@/components/ui/button";
import { EmptyCard, LoadError, PageHead, Panel, Stat, Table, TopicBar } from "@/components/partner/bits";
import { LineChart } from "@/components/partner/charts";
import { dayMonth } from "@/components/partner/util";
import type { Scorecard } from "@/components/partner/types";

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;

/** T12: one student's scorecard, only when they agreed to share. */
function StudentScorecard() {
  const { id } = useParams<{ id: string }>();
  const { data: s, error, loading, reload } = useApi<Scorecard>(`/partner/students/${id}/scorecard`);
  const back = { href: "/centre/students", label: "Students" };

  if (loading && !s) {
    return (
      <div className="flex flex-col gap-5" aria-busy>
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-14 rounded-[16px]" />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-[72px] rounded-[18px]" />)}</div>
        <div className="grid gap-5 lg:grid-cols-2"><Skeleton className="h-52 rounded-[20px]" /><Skeleton className="h-52 rounded-[20px]" /></div>
      </div>
    );
  }
  if (!s) {
    if (error?.status === 403)
      return (
        <>
          <PageHead title="Scorecard" back={back} />
          <EmptyCard glyph="lock" title="This student isn't sharing scores">
            They chose not to share their progress with the centre. They can turn it on in Settings. You still earn from them.
          </EmptyCard>
        </>
      );
    return (
      <>
        <PageHead title="Scorecard" back={back} />
        <LoadError error={error} onRetry={reload} what="this scorecard" />
      </>
    );
  }

  const weakest = s.topics[0];
  const mocks = s.attempts.filter((a) => a.mode === "mock" || a.mode === "exam").length;
  // Average by paper, from the tests we have.
  const byPaper = Object.entries(
    s.attempts.reduce<Record<string, { sum: number; n: number }>>((m, a) => {
      const k = a.course || "Other";
      m[k] = { sum: (m[k]?.sum ?? 0) + a.pct, n: (m[k]?.n ?? 0) + 1 };
      return m;
    }, {}),
  ).map(([name, v]) => ({ name, pct: v.sum / v.n }));

  return (
    <>
      <PageHead
        title={s.student.name}
        sub={s.subtitle ?? [s.student.stage, s.student.institution].filter(Boolean).join(", ")}
        back={back}
        action={<Button kind="secondary" size="md" icon="download" onClick={() => window.print()}>Export PDF</Button>}
      />
      <h1 className="hidden font-display text-[26px] font-extrabold print:block">{s.student.name}</h1>

      {weakest && (
        <div className="flex items-start gap-3 rounded-[16px] bg-sky px-4 py-3.5 text-navy" role="note">
          <Icon name="bulb" size={20} color="#0C2947" />
          <span className="flex flex-col gap-0.5">
            <strong className="text-[15px]">{weakest.name} is the weakest topic</strong>
            <span className="text-[13px]">{Math.round(weakest.pct)}% over {weakest.answered} questions. Worth covering in class.</span>
          </span>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Stat label="Average" value={s.average == null ? "–" : `${Math.round(s.average)}%`} />
        <Stat label="Tests" value={s.tests} />
        <Stat label="Mocks" value={mocks} />
        <Stat label="Per question" value={s.secondsPerQuestion == null ? "–" : `${Math.round(s.secondsPerQuestion)} s`} />
        {s.streak != null && <Stat label="Day streak" value={s.streak} />}
      </div>

      {s.tests === 0 ? (
        <EmptyCard glyph="paper" title="No tests yet">They have signed up but haven&apos;t finished a test. Their scorecard fills in as they practise.</EmptyCard>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[1.1fr_1fr] lg:items-start">
          <div className="flex flex-col gap-5">
            <Panel title={`Last ${s.last10.length} tests`}>
              <LineChart points={s.last10} />
            </Panel>
            <Panel title="Every test">
              <Table head={["Test", "Date", "Right, wrong, blank", "Time"]} align={["l", "l", "l", "r"]}>
                {s.attempts.map((a) => (
                  <tr key={a.id} className="hover:bg-raised/60">
                    <td className="py-2 font-bold">
                      <Link href={`/centre/students/${s.student.id}/tests/${a.id}`} className="hover:underline">{a.title}</Link>
                    </td>
                    <td className="whitespace-nowrap">{dayMonth(a.at)}</td>
                    <td className="tabular">{a.right}, {a.wrong}, {a.skipped}</td>
                    <td className="text-right tabular">{clock(a.seconds)}</td>
                  </tr>
                ))}
              </Table>
            </Panel>
          </div>
          <div className="flex flex-col gap-5">
            {byPaper.length > 0 && (
              <Panel title="Average by paper">
                {byPaper.map((p) => <TopicBar key={p.name} name={p.name} value={`${Math.round(p.pct)}%`} pct={p.pct} />)}
              </Panel>
            )}
            {s.topics.length > 0 && (
              <Panel title="By topic">
                {s.topics.map((t) => <TopicBar key={`${t.course}-${t.name}`} name={t.name} value={`${Math.round(t.pct)}%`} pct={t.pct} />)}
              </Panel>
            )}
          </div>
        </div>
      )}
    </>
  );
}

export default function Page() {
  return (
    <Suspense>
      <StudentScorecard />
    </Suspense>
  );
}
