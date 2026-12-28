"use client";
import Link from "next/link";
import { useState } from "react";
import { useApi } from "@/lib/use-api";
import { Pill, Skeleton } from "@/components/ui/kit";
import { ButtonLink } from "@/components/ui/button";
import { useCentre } from "@/components/partner/centre";
import { EmptyCard, Initials, LoadError, PageHead } from "@/components/partner/bits";
import type { CentreStudents } from "@/components/partner/types";

const ini = (s: string) => s.split(/\s+/).filter(Boolean).map((w) => w[0]).join("").slice(0, 2).toUpperCase();

/** T14: a card per student who shares scores, best first, by level. */
export default function Scorecards() {
  const { owner } = useCentre();
  const { data, error, loading, reload } = useApi<CentreStudents>("/partner/students");
  const [picked, setPicked] = useState<string | null>(null);

  if (loading && !data) {
    return (
      <div className="flex flex-col gap-5" aria-busy>
        <PageHead title="Scorecards" />
        <div className="flex gap-2">{Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-9 w-28 rounded-full" />)}</div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-[146px] rounded-[20px]" />)}</div>
      </div>
    );
  }
  if (!data) return <><PageHead title="Scorecards" /><LoadError error={error} onRetry={reload} what="scorecards" /></>;

  const sharing = data.students.filter((s) => s.sharing);
  if (data.students.length === 0) {
    return (
      <>
        <PageHead title="Scorecards" />
        <EmptyCard glyph="award" title="No students yet" action={owner ? <ButtonLink href="/centre/share" size="md">Share your link</ButtonLink> : undefined}>
          Scorecards appear here once students sign up through your link and agree to share their progress.
        </EmptyCard>
      </>
    );
  }
  if (sharing.length === 0) {
    const n = data.students.length;
    return (
      <>
        <PageHead title="Scorecards" />
        <EmptyCard glyph="award" title="No one is sharing scores yet">
          {n} {n === 1 ? "student" : "students"} signed up and chose not to share. They can turn it on in Settings, under What I&apos;m preparing for. You still earn from them.
        </EmptyCard>
      </>
    );
  }

  const stages = data.stages.filter((s) => sharing.some((x) => x.stage === s.name));
  const stage = picked ?? stages[0]?.name ?? "";
  const shown = (stage ? sharing.filter((s) => s.stage === stage) : sharing).sort((a, b) => (b.average ?? -1) - (a.average ?? -1));

  return (
    <>
      <PageHead title="Scorecards" />
      {error && <LoadError error={error} onRetry={reload} what="the latest scores" />}
      {stages.length > 1 && (
        <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 lg:mx-0 lg:flex-wrap lg:px-0">
          {stages.map((s) => (
            <Pill key={s.name} on={stage === s.name} onClick={() => setPicked(s.name)}>{s.name}</Pill>
          ))}
        </div>
      )}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {shown.map((s) => (
          <Link key={s.id} href={`/centre/students/${s.id}`} className="flex flex-col gap-3 rounded-[20px] border-[1.5px] border-line bg-surface p-4 transition-colors duration-[120ms] hover:bg-raised">
            <span className="flex items-center gap-3">
              <Initials text={ini(s.name)} size={34} />
              <strong className="truncate text-[15px]">{s.name}</strong>
            </span>
            <strong className="font-display text-[34px] leading-none font-extrabold tabular">{s.average == null ? "–" : `${Math.round(s.average)}%`}</strong>
            <span className="block h-2 w-full overflow-hidden rounded-full bg-raised2">
              <span className="block h-full rounded-full bg-ink" style={{ width: `${s.average ?? 0}%` }} />
            </span>
            <span className="truncate text-[13px] text-ink2">{s.weakest ? `Weakest: ${s.weakest}` : "Not enough tests yet"}</span>
          </Link>
        ))}
      </div>
      <p className="text-[13px] text-ink2">
        Only students who agreed to share appear here. {sharing.length} of {data.students.length} have.
      </p>
    </>
  );
}
