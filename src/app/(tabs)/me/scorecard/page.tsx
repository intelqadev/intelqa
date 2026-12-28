"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useAuth } from "@/lib/auth";
import { useApi } from "@/lib/use-api";
import { startOnline } from "@/lib/start";
import { Skeleton } from "@/components/ui/kit";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Columns, Empty, LoadError, Page, PageHead, Section, Stat } from "@/components/account/ui";
import type { Scorecard } from "@/components/account/types";

const MODE: Record<string, string> = { exam: "Mock", drill: "Quick drill", topic: "Topic practice", retry: "Retry mistakes", daily: "Daily challenge", challenge: "Challenge", quiz: "Quiz" };

/** Ten points joined by a line; the latest is the coral dot. Scaled to the scores' own range. */
function Trend({ points }: { points: { pct: number }[] }) {
  const w = 340, h = 120, pad = 6;
  const vals = points.map((p) => p.pct);
  const lo = Math.max(0, Math.min(...vals) - 15), hi = Math.min(100, Math.max(...vals) + 15);
  const x = (i: number) => pad + (i * (w - pad * 2)) / Math.max(1, points.length - 1);
  const y = (v: number) => h - pad - ((v - lo) / Math.max(1, hi - lo)) * (h - pad * 2);
  const d = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(p.pct).toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-[132px] w-full border-y border-line lg:h-[168px]" preserveAspectRatio="none" role="img" aria-label={`Last ${points.length} tests: ${vals.map((v) => `${Math.round(v)}%`).join(", ")}`}>
      <line x1="0" x2={w} y1={h / 2} y2={h / 2} stroke="var(--line)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
      <path d={d} fill="none" stroke="var(--ink)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      {points.map((p, i) => (
        <circle key={i} cx={x(i)} cy={y(p.pct)} r={i === points.length - 1 ? 5 : 3} fill={i === points.length - 1 ? "#FF6945" : "var(--ink)"} />
      ))}
    </svg>
  );
}

/** I12: the student's own scorecard, the same one a centre or an admin sees. */
export default function MyScorecard() {
  const { me } = useAuth();
  const router = useRouter();
  const { data, error, reload } = useApi<Scorecard>("/me/scorecard");
  const [busy, setBusy] = useState(false);

  if (!data && error) {
    return (
      <Page width="narrow">
        <PageHead title="My scorecard" />
        <div className="pt-6"><LoadError title="Your scorecard did not load" message={error.message} onRetry={reload} /></div>
      </Page>
    );
  }
  if (!data) {
    return (
      <Page width="wide">
        <PageHead title="My scorecard" />
        <div className="flex flex-col gap-4 pt-6" aria-busy="true">
          <div className="grid grid-cols-3 gap-2.5"><Skeleton className="h-[96px] rounded-[20px]" /><Skeleton className="h-[96px] rounded-[20px]" /><Skeleton className="h-[96px] rounded-[20px]" /></div>
          <Skeleton className="h-[196px] rounded-[24px]" />
          <Skeleton className="h-6 w-2/5 rounded-full" />
          <Skeleton className="h-5 rounded-full" />
          <Skeleton className="h-5 rounded-full" />
          <Skeleton className="h-5 rounded-full" />
        </div>
      </Page>
    );
  }
  if (!data.tests) {
    const course = me?.courses.find((c) => c.status === "live") ?? me?.courses[0];
    return (
      <Page width="narrow">
        <PageHead title="My scorecard" />
        <Empty
          glyph="award"
          title="Sit a test to start your scorecard"
          action={
            <Button
              full
              className="lg:w-[200px] lg:flex-none"
              loading={busy}
              working="Starting"
              onClick={async () => {
                if (!course) return router.push("/practise");
                setBusy(true);
                try {
                  router.push(await startOnline({ mode: "drill", courseId: course.id, size: 10 }));
                } catch {
                  setBusy(false);
                }
              }}
            >
              Start a quick drill
            </Button>
          }
        >
          After one test you see your score. After ten you see your trend.
        </Empty>
      </Page>
    );
  }

  const trendTag =
    data.trend === "up" ? ["bg-ok-tint text-ok-text", `Up ${data.trendPoints} point${data.trendPoints === 1 ? "" : "s"}`]
    : data.trend === "down" ? ["bg-bad-tint text-bad-text", `Down ${data.trendPoints} point${data.trendPoints === 1 ? "" : "s"}`]
    : data.trend === "flat" ? ["bg-raised text-ink", "Steady"]
    : null;
  const weakest = data.topics.slice(0, 3);

  const main = (
    <>
      <PageHead title="My scorecard" />
      <div className="flex gap-2.5 pt-6 lg:gap-2 lg:pt-5">
        <Stat value={data.average != null ? `${Math.round(data.average)}%` : "None"} label="average" />
        <Stat value={data.tests.toLocaleString()} label="tests" />
        <Stat value={data.secondsPerQuestion != null ? `${Math.round(data.secondsPerQuestion)} s` : "None"} label="a question" />
      </div>
      {data.last10.length > 1 && (
        <section className="pt-6">
          <Section title={`Last ${data.last10.length} tests`} right={trendTag && <span className={`rounded-[8px] px-2.5 py-1 text-[14px] font-bold lg:text-[11px] ${trendTag[0]}`}>{trendTag[1]}</span>} />
          <div className="pt-4"><Trend points={data.last10} /></div>
        </section>
      )}
    </>
  );

  const side = (
    <>
      {weakest.length > 0 && (
        <section className="flex flex-col gap-4 pt-7 lg:gap-3 lg:pt-0">
          <Section title="Topics to work on" />
          {weakest.map((t) => (
            <div key={`${t.course}-${t.name}`} className="flex flex-col gap-2">
              <div className="flex justify-between gap-3 text-[18px] text-ink lg:text-[14px]">
                <span className="min-w-0 truncate">{t.name}</span>
                <strong className="font-bold tabular">{Math.round(t.pct)}%</strong>
              </div>
              <span className="block h-2 overflow-hidden rounded-full bg-raised2" role="progressbar" aria-valuenow={Math.round(t.pct)} aria-valuemin={0} aria-valuemax={100} aria-label={t.name}>
                <span className="block h-full rounded-full bg-ink" style={{ width: `${t.pct}%` }} />
              </span>
            </div>
          ))}
        </section>
      )}
      <section className="flex flex-col pt-7 lg:pt-6">
        <Section title="Every test" />
        <div className="flex flex-col pt-2">
          {data.attempts.map((a, i) => (
            <Link key={a.id} href={`/result?id=${a.id}`} className={`flex items-center gap-4 py-3 hover:bg-raised/60 ${i < data.attempts.length - 1 ? "border-b border-line" : ""}`}>
              <span className="flex h-[52px] w-[52px] flex-none items-center justify-center rounded-[14px] bg-raised text-[15px] font-bold text-ink lg:h-10 lg:w-10 lg:text-[11px]" aria-hidden>
                {a.course.replace(/[^A-Za-z]/g, "").slice(0, 2).toUpperCase() || a.course.slice(0, 2)}
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <strong className="truncate text-[17px] font-bold text-ink lg:text-[14px]">{MODE[a.mode] ?? a.title}, {a.score} of {a.total}</strong>
                <span className="text-[15px] text-ink2 lg:text-[12px]">{new Date(a.at).toLocaleDateString("en-GB", { day: "numeric", month: "long" })}</span>
              </span>
              <Icon name="chevR" size={20} color="var(--ink2)" />
            </Link>
          ))}
        </div>
      </section>
    </>
  );

  return (
    <Page width="wide">
      <Columns main={main} side={side} />
    </Page>
  );
}
