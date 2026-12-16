"use client";
import Link from "next/link";
import { useApi } from "@/lib/use-api";
import { useOnline } from "@/lib/use-online";
import { askForPremium } from "@/lib/premium";
import type { CardCourse } from "@/lib/types";
import { AppBar, Banner, Bar, EmptyState, Skeleton } from "@/components/ui/kit";
import { PremiumTag } from "@/components/premium";
import { Icon } from "@/components/ui/icon";

/** What's waiting in a course's flashcards today. */
function cardsLine(c: CardCourse) {
  const bits = [c.due ? `${c.due} to review` : null, c.fresh ? `${c.fresh} new` : null].filter(Boolean);
  return bits.length ? bits.join(" · ") : "Done for today";
}

/** Flashcards in every course the student takes. */
export default function Cards() {
  const online = useOnline();
  const { data, error } = useApi<{ locked: boolean; courses: CardCourse[] }>("/cards");
  const row = "flex w-full flex-col gap-3 rounded-[20px] border border-line bg-surface px-5 py-5 text-left transition-colors hover:border-ink3";
  return (
    <>
      <AppBar title="Flashcards" />
      <main className="flex flex-col gap-4 px-5 pb-6">
        <p className="text-[15px] leading-relaxed text-ink2">Try to remember the answer, then say how it went. Hard cards come back soon and easy ones wait longer, so a few minutes a day is enough.</p>
        {!online && <Banner icon="offline">You&apos;re offline. Flashcards need data.</Banner>}
        {!data && !error && <Skeleton className="h-40 rounded-[20px]" />}
        {!data && error && online && <Banner tone="bad" icon="alert">{error.message}</Banner>}
        {data?.courses.map((c) => {
          const body = (
            <>
              <span className="flex items-center gap-3">
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <strong className="font-mono text-sm">{c.code}</strong>
                  <span className="truncate text-[13px] text-ink2">{c.title}</span>
                </span>
                {data.locked ? <PremiumTag /> : <Icon name="chevR" size={18} color="var(--ink3)" />}
              </span>
              {data.locked ? (
                <span className="text-[13px] text-ink2">{c.cards} cards</span>
              ) : (
                <>
                  <Bar pct={(c.seen / c.cards) * 100} />
                  <span className="flex justify-between gap-3 text-[13px] text-ink2"><strong className="text-ink">{cardsLine(c)}</strong>{c.seen} of {c.cards} started</span>
                </>
              )}
            </>
          );
          return data.locked ? (
            <button key={c.id} className={row} onClick={() => askForPremium("Flashcards are part of Premium.")}>{body}</button>
          ) : (
            <Link key={c.id} href={`/study?course=${c.id}`} className={row}>{body}</Link>
          );
        })}
        {data && !data.courses.length && (
          <EmptyState glyph="layers" tone="accent" title="No flashcards yet">They&apos;re made from your course materials, and they&apos;ll show up here when your course gets its first set.</EmptyState>
        )}
      </main>
    </>
  );
}
