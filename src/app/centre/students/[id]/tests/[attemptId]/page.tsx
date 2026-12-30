"use client";
import { Suspense } from "react";
import { useParams } from "next/navigation";
import { useApi } from "@/lib/use-api";
import { Skeleton, Tag } from "@/components/ui/kit";
import { LoadError, PageHead, Panel, TopicBar } from "@/components/partner/bits";
import { ScoreRing } from "@/components/partner/charts";
import { dayMonth } from "@/components/partner/util";
import type { AttemptDetail, Scorecard } from "@/components/partner/types";

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;

/** T13: one test from a student's scorecard, the score and how each topic went. */
function OneTest() {
  const { id, attemptId } = useParams<{ id: string; attemptId: string }>();
  const { data, error, loading, reload } = useApi<AttemptDetail>(`/partner/students/${id}/attempts/${attemptId}`);
  // Only for the student's name in the crumb; the scorecard is usually cached already.
  const card = useApi<Scorecard>(`/partner/students/${id}/scorecard`);
  const back = { href: `/centre/students/${id}`, label: card.data?.student.name ?? "Scorecard" };

  if (loading && !data) {
    return (
      <div className="flex flex-col gap-5" aria-busy>
        <Skeleton className="h-9 w-72" />
        <div className="grid gap-8 lg:grid-cols-[300px_1fr]">
          <Skeleton className="mx-auto h-[200px] w-[200px] rounded-full" />
          <Skeleton className="h-56 rounded-[20px]" />
        </div>
      </div>
    );
  }
  if (!data) {
    return (
      <>
        <PageHead title="Test" back={back} />
        <LoadError error={error} onRetry={reload} what="this test" />
      </>
    );
  }

  const a = data.attempt;
  return (
    <>
      <PageHead title={a.title} sub={`${dayMonth(a.at)}, ${clock(a.seconds)}`} back={back} />
      <div className="grid gap-8 lg:grid-cols-[280px_1fr] lg:items-start lg:gap-12">
        <div className="flex flex-col items-center gap-4">
          <ScoreRing right={a.right} wrong={a.wrong} total={a.total} />
          <div className="flex flex-wrap justify-center gap-2">
            <Tag tone="ok">{a.right} right</Tag>
            <Tag tone="bad">{a.wrong} wrong</Tag>
            <Tag tone="grey">{a.skipped} blank</Tag>
          </div>
        </div>
        {data.topics.length > 0 && (
          <Panel title="By topic">
            {data.topics.map((t) => (
              <TopicBar key={t.name} name={t.name} value={`${t.right} of ${t.total}`} pct={t.total ? (t.right / t.total) * 100 : 0} />
            ))}
          </Panel>
        )}
      </div>
    </>
  );
}

export default function Page() {
  return (
    <Suspense>
      <OneTest />
    </Suspense>
  );
}
