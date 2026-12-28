"use client";
import Link from "next/link";
import { useState } from "react";
import { useAuth } from "@/lib/auth";
import { useDownloads } from "@/lib/use-downloads";
import { useOnline } from "@/lib/use-online";
import { useApi } from "@/lib/use-api";
import type { CardCourse, StudentQuiz } from "@/lib/types";
import { QuizCard, contentLine } from "@/components/quiz-card";
import { Banner, Skeleton } from "@/components/ui/kit";
import { ButtonLink } from "@/components/ui/button";
import { CourseRow } from "@/components/ui/form";
import { Icon } from "@/components/ui/icon";
import { PremiumTag } from "@/components/premium";
import { IconTile, ListRow, SectionHead, courseName, coursesWord, type MeMore } from "@/components/practice/ui";

/** D1: quizzes waiting, flashcards, then the student's courses. */
export default function Practise() {
  const { me } = useAuth();
  const more = me as MeMore | null;
  const path = more?.path ?? "university";
  const downloads = useDownloads();
  const online = useOnline();
  const courses = me?.courses ?? [];
  const tests = useApi<{ quizzes: StudentQuiz[] }>(online ? "/quizzes" : null);
  const cards = useApi<{ locked: boolean; courses: CardCourse[] }>(online ? "/cards" : null);
  const [showClosed, setShowClosed] = useState(false);

  const all = tests.data?.quizzes ?? [];
  const live = all.filter((q) => q.status === "live");
  const closed = all.filter((q) => q.status === "closed");
  const inCourse = (id: string) => live.filter((q) => q.course.id === id);
  // The next quiz in each course: the one in progress, else the first not sat.
  const next = [...new Set(live.map((q) => q.course.id))]
    .map((id) => {
      const list = inCourse(id);
      const q = list.find((x) => x.openAttemptId) ?? list.find((x) => !x.sittings && !x.locked) ?? list.find((x) => !x.sittings) ?? list[0];
      return { q, done: list.filter((x) => x.sittings).length, total: list.length };
    })
    .sort((a, b) => Number(!!b.q.openAttemptId) - Number(!!a.q.openAttemptId));
  const due = cards.data?.courses.reduce((s, c) => s + c.due, 0) ?? 0;
  const free = me?.premium?.full === false;
  const firstWithPapers = courses.find((c) => c.papers > 0) ?? courses[0];
  const name = (c: { code: string; title: string }) => courseName(c, path);

  const quizzes = (
    <section className="flex flex-col">
      {tests.loading && !tests.data ? (
        <>
          <SectionHead title="Quizzes" />
          {[0, 1, 2].map((k) => (
            <div key={k} className="flex items-center gap-4 py-3.5">
              <Skeleton className="h-[52px] w-[52px] rounded-[16px]" />
              <div className="flex flex-1 flex-col gap-2.5"><Skeleton className="h-4 w-1/2" /><Skeleton className="h-3 w-2/3" /></div>
            </div>
          ))}
        </>
      ) : !online ? (
        <>
          <SectionHead title="Quizzes" />
          <Banner icon="offline" title="No network">Quizzes need data so everyone sits the same set. Saved courses still work.</Banner>
        </>
      ) : tests.error && !tests.data ? (
        <>
          <SectionHead title="Quizzes" />
          <Banner tone="bad" icon="alert" title="Quizzes did not load" action={<button type="button" className="font-bold" onClick={tests.reload}>Retry</button>}>Your scores are safe.</Banner>
        </>
      ) : next.length ? (
        <>
          <SectionHead title="Quizzes" />
          <div className="divide-y divide-line">
            {next.map(({ q, done, total }) => (
              <QuizCard
                key={q.id}
                q={q}
                tile="course"
                sub={`${name(q.course)}, ${q.openAttemptId ? "started, tap to finish" : `${done} of ${total} done`}`}
              />
            ))}
          </div>
        </>
      ) : (
        // D1 empty: no quizzes, but papers and drills are open.
        <div className="flex flex-col gap-4 pt-8 pb-4">
          <IconTile glyph="zap" tone="sky" />
          <h2 className="font-display text-[30px] leading-tight">No quizzes this week</h2>
          <p className="-mt-1 text-[17px] leading-relaxed text-ink2">Your admins add them through the semester. Past papers and drills are open now.</p>
          {firstWithPapers && <ButtonLink href={`/course?id=${firstWithPapers.id}&drill=1`} full className="lg:w-auto lg:self-start">Start a quick drill</ButtonLink>}
        </div>
      )}
    </section>
  );

  const flash = (
    <div className="pt-4">
      <ListRow
        href="/cards"
        tile={<IconTile glyph="cards" tone="sky" />}
        title="Flashcards"
        sub={!online ? "Needs data" : cards.loading && !cards.data ? "Loading" : free ? "Core ideas from your course materials" : due ? `${due} to review today` : "Nothing due today"}
        right={free ? <PremiumTag /> : undefined}
        chevron={!free}
      />
    </div>
  );

  const courseList = (
    <section className="flex flex-col">
      <SectionHead title={`Your ${coursesWord(path)}`} link={online ? { label: "Add or remove", href: "/practise/courses" } : undefined} />
      {courses.length === 0 ? (
        <p className="py-4 text-[15px] text-ink3">Nothing added yet. Tap Add or remove to pick yours.</p>
      ) : (
        <div className="divide-y divide-line">
          {courses.map((c) => {
            const saved = downloads.has(c.id);
            const usable = online || saved;
            const line = contentLine({ papers: c.papers, quizzes: inCourse(c.id).length });
            return (
              <CourseRow
                key={c.id}
                code={c.code}
                title={name(c)}
                sub={!usable ? "Not downloaded" : c.status !== "live" ? "Coming soon" : line || "Nothing here yet"}
                muted={!usable}
                href={usable ? `/course?id=${c.id}` : undefined}
                right={usable ? <Icon name="chevR" size={22} color="var(--ink2)" /> : <Icon name="lock" size={20} color="var(--ink4)" label="Needs data" />}
              />
            );
          })}
        </div>
      )}
      {closed.length > 0 && (
        <div className="pt-6">
          <button type="button" onClick={() => setShowClosed((v) => !v)} aria-expanded={showClosed} className="flex w-full items-center justify-between py-3 text-left">
            <span className="text-[18px] font-bold">Closed tests you sat</span>
            <Icon name={showClosed ? "chevD" : "chevR"} size={22} color="var(--ink2)" />
          </button>
          {showClosed && (
            <div className="divide-y divide-line">
              {closed.map((q) => <QuizCard key={q.id} q={q} tile="course" sub={`${name(q.course)}${q.best != null ? `, best ${q.best}%` : ""}`} />)}
            </div>
          )}
        </div>
      )}
    </section>
  );

  return (
    <div className="flex flex-col gap-4 px-6 pb-8 lg:grid lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start lg:gap-12 lg:px-0">
      <div className="flex min-w-0 flex-col gap-2">
        <div className="flex items-center justify-between pt-5 lg:pt-0">
          <h1 className="font-display text-[38px] leading-none lg:text-[36px]">Practise</h1>
          <Link href="/practise/courses?find=1" aria-label={`Find ${coursesWord(path)}`} className="-mr-2 flex h-11 w-11 items-center justify-center rounded-full hover:bg-raised">
            <Icon name="zoom" size={26} />
          </Link>
        </div>
        {quizzes}
        {flash}
      </div>
      <div className="flex min-w-0 flex-col">{courseList}</div>
    </div>
  );
}
