"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { useApi } from "@/lib/use-api";
import { Pill, Skeleton, Tag } from "@/components/ui/kit";
import { Button, ButtonLink } from "@/components/ui/button";
import { useCentre } from "@/components/partner/centre";
import { EmptyCard, LoadError, PageHead, Stat, Table, TrendTag } from "@/components/partner/bits";
import { downloadCsv, lastSeen, naira } from "@/components/partner/util";
import type { CentreStudents } from "@/components/partner/types";

export default function StudentsPage() {
  return (
    <Suspense fallback={<StudentsSkeleton />}>
      <Students />
    </Suspense>
  );
}

/** T11 Students by level (owner) and T21 (what a tutor sees: their levels, no money columns). */
function Students() {
  const { overview: o, owner } = useCentre();
  const router = useRouter();
  const attention = useSearchParams().get("attention") === "1";
  const { data, error, loading, reload } = useApi<CentreStudents>(`/partner/students${attention ? "?attention=1" : ""}`);
  const [picked, setPicked] = useState<string | null>(null);
  const cycle = o.partner.cycleWord ?? "diet";
  const c = o.counts;

  if (loading && !data) return <StudentsSkeleton />;

  const stages = (data?.stages ?? []).filter((s) => s.count > 0);
  const stage = picked ?? (stages.length > 1 ? stages[0].name : "");
  const shown = data ? (stage ? data.students.filter((s) => s.stage === stage) : data.students) : [];

  const head = (
    <PageHead
      title="Students"
      action={
        owner && data && data.students.length > 0 ? (
          <Button
            kind="secondary"
            size="md"
            icon="download"
            onClick={() =>
              downloadCsv(`${o.partner.code.toLowerCase()}-students.csv`, [
                ["Student", "Level", "Papers", "Tests", "Average", "Trend", "Weakest topic", "Last active", "Plan"],
                ...shown.map((s) => [s.name, s.stage, s.papers, s.tests, s.average == null ? "" : `${Math.round(s.average)}%`, s.sharing ? s.trend : "Not sharing", s.weakest, lastSeen(s.lastActive), s.premium ? "Paid" : "Free"]),
              ])
            }
          >
            Export
          </Button>
        ) : undefined
      }
    />
  );

  if (!data) return <>{head}<LoadError error={error} onRetry={reload} what="your students" /></>;

  if (data.students.length === 0 && !attention) {
    return (
      <>
        {head}
        <EmptyCard glyph="profile" title="No students yet" action={owner ? <ButtonLink href="/centre/share" size="md">Share your link</ButtonLink> : undefined}>
          {owner
            ? "Share your link in class or put the poster on the wall. Students appear here as soon as they sign up."
            : "Students at your levels appear here as soon as they sign up through the centre's link."}
        </EmptyCard>
      </>
    );
  }

  return (
    <>
      {head}
      {error && <LoadError error={error} onRetry={reload} what="the latest numbers" />}

      <div className={`grid grid-cols-2 gap-3 ${owner ? "lg:grid-cols-5" : ""}`}>
        <Stat label="Signed up" value={c.signedUp} />
        {owner && <Stat label={`Paying this ${cycle}`} value={c.paying} />}
        {owner && <Stat label={`Earned this ${cycle}`} value={naira(c.earnedThisCycle)} />}
        {owner && <Stat label="All time" value={naira(c.earnedAllTime)} />}
        <Stat label="Need attention" value={c.needAttention} />
      </div>

      <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 lg:mx-0 lg:flex-wrap lg:px-0">
        {attention && (
          <Pill on onClick={() => router.replace("/centre/students")}>
            Need attention ✕
          </Pill>
        )}
        {stages.map((s) => (
          <Pill key={s.name} on={stage === s.name} onClick={() => setPicked(s.name)}>
            {s.name}, {s.count}
          </Pill>
        ))}
        {stages.length > 1 && (
          <Pill on={stage === ""} onClick={() => setPicked("")}>
            All, {data.students.length}
          </Pill>
        )}
      </div>

      {shown.length === 0 ? (
        <p className="py-6 text-[15px] text-ink2">{attention ? "Nobody here needs attention right now." : "Nobody at this level yet."}</p>
      ) : (
        <Table
          head={owner ? ["Student", "Papers", "Tests", "Average", "Trend", "Weakest topic", "Last active", "Plan"] : ["Student", "Tests", "Average", "Trend", "Weakest topic", "Last active"]}
          align={owner ? ["l", "r", "r", "r", "l", "l", "l", "l"] : ["l", "r", "r", "l", "l", "l"]}
        >
          {shown.map((s) => {
            const dash = <span className="text-ink3">–</span>;
            return (
              <tr key={s.id} className="hover:bg-raised/60">
                <td className="font-bold">
                  {s.sharing ? <Link href={`/centre/students/${s.id}`} className="hover:underline">{s.name}</Link> : s.name}
                </td>
                {owner && <td className="text-right tabular">{s.sharing && s.papers != null ? s.papers : dash}</td>}
                <td className="text-right tabular">{s.sharing && s.tests != null ? s.tests : dash}</td>
                <td className="text-right tabular">{s.sharing && s.average != null ? `${Math.round(s.average)}%` : dash}</td>
                <td><TrendTag s={s} /></td>
                <td>{s.sharing && s.weakest ? s.weakest : dash}</td>
                <td>{s.sharing ? lastSeen(s.lastActive) : dash}</td>
                {owner && <td>{s.premium ? <Tag tone="ok">Paid</Tag> : <Tag tone="grey">Free</Tag>}</td>}
              </tr>
            );
          })}
        </Table>
      )}
      <p className="text-[13px] text-ink2">You never see email addresses, phone numbers or payment details.</p>
    </>
  );
}

function StudentsSkeleton() {
  return (
    <div className="flex flex-col gap-5" aria-busy aria-label="Loading students">
      <h1 className="font-display text-[26px] font-extrabold lg:text-[28px]">Students</h1>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-[72px] rounded-[18px]" />)}
      </div>
      <Skeleton className="h-[34px] rounded-[12px]" />
      <div className="flex flex-col gap-4 px-3">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="flex items-center gap-4">
            <Skeleton className="h-3 w-[140px]" />
            <span className="flex-1" />
            <Skeleton className="h-3 w-[46px]" />
            <Skeleton className="h-3 w-[46px]" />
            <Skeleton className="hidden h-3 w-[84px] sm:block" />
            <Skeleton className="hidden h-3 w-[84px] sm:block" />
          </div>
        ))}
      </div>
    </div>
  );
}
