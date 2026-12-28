"use client";
import type { StudentQuiz } from "@/lib/types";
import { Icon } from "@/components/ui/icon";
import { CourseTile } from "@/components/ui/form";
import { Tag } from "@/components/ui/kit";
import { PremiumTag } from "@/components/premium";
import { ListRow } from "@/components/practice/ui";

const weekday = (iso: string) => {
  const d = new Date(iso);
  const days = (d.getTime() - Date.now()) / 864e5;
  // Within the week a day name reads better ("closes Friday"); further out, the date.
  return days >= 0 && days < 6 ? d.toLocaleDateString("en-GB", { weekday: "long" }) : d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
};

/** One line of facts about a test: "20 questions, closes Friday". */
export function quizFacts(q: StudentQuiz) {
  return [`${q.questions} questions`, q.status === "closed" ? "closed" : q.closesAt ? `closes ${weekday(q.closesAt)}` : null].filter(Boolean).join(", ");
}

/** What a course has to practise: "5 papers, 9 quizzes". Empty when there's nothing yet. */
export function contentLine(c: { papers: number; quizzes?: number }) {
  return [c.papers ? `${c.papers} paper${c.papers === 1 ? "" : "s"}` : null, c.quizzes ? `${c.quizzes} quiz${c.quizzes === 1 ? "" : "zes"}` : null].filter(Boolean).join(", ");
}

export function quizHref(q: StudentQuiz) {
  return q.openAttemptId ? `/session?id=${q.openAttemptId}` : `/quiz?id=${q.id}`;
}

/** The tag on the right of a quiz: Resume, Premium or New. */
export function QuizTag({ q }: { q: StudentQuiz }) {
  if (q.openAttemptId) return <Tag>Resume</Tag>;
  if (q.locked && q.status === "live") return <PremiumTag />;
  if (!q.sittings && q.status === "live") return <Tag tone="sky">New</Tag>;
  return null;
}

/**
 * A quiz set by a course admin, as a list row. `tile` "course" shows the course letters (Practise);
 * otherwise a file icon, sky while new (Home). Opens its start screen, or the unfinished sitting.
 */
export function QuizCard({ q, tile = "icon", sub }: { q: StudentQuiz; tile?: "icon" | "course"; sub?: string; showCourse?: boolean }) {
  const fresh = !q.sittings && !q.openAttemptId && !q.locked;
  const line = sub ?? (q.openAttemptId ? "Started, tap to finish" : q.best != null ? `Best ${q.best}%, sat ${q.sittings === 1 ? "once" : `${q.sittings} times`}` : quizFacts(q));
  return (
    <ListRow
      href={quizHref(q)}
      tile={
        tile === "course" ? (
          <CourseTile code={q.course.code} size={52} />
        ) : (
          <span className={`flex h-[52px] w-[52px] flex-none items-center justify-center rounded-[16px] ${fresh ? "bg-sky text-navy" : "bg-raised text-ink"}`} aria-hidden>
            <Icon name="paper" size={24} />
          </span>
        )
      }
      title={q.title}
      sub={line}
      right={<QuizTag q={q} />}
      muted={q.status === "closed"}
    />
  );
}
