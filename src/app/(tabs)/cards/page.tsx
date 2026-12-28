"use client";
import { useRouter } from "next/navigation";
import { useApi } from "@/lib/use-api";
import { useOnline } from "@/lib/use-online";
import { askForPremium } from "@/lib/premium";
import type { CardCourse } from "@/lib/types";
import { Banner, Skeleton } from "@/components/ui/kit";
import { CourseTile } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { PremiumTag } from "@/components/premium";
import { Columns, Empty, LoadError, Page, PageHead, Row } from "@/components/account/ui";

/** What's waiting in a course's flashcards today. */
function cardsLine(c: CardCourse) {
  const bits = [c.due ? `${c.due} to review` : null, c.fresh ? `${c.fresh} new` : null].filter(Boolean);
  return bits.length ? bits.join(", ") : "Done for today";
}

const LOCKED = ["Flashcards are part of Premium", "They bring back what you are about to forget, made from your course notes."] as const;

/** G6: flashcards in every course the student takes. */
export default function Cards() {
  const router = useRouter();
  const online = useOnline();
  const { data, error, reload } = useApi<{ locked: boolean; courses: CardCourse[] }>("/cards");
  const courses = data?.courses ?? [];
  const due = courses.reduce((s, c) => s + c.due, 0);
  const fresh = courses.reduce((s, c) => s + c.fresh, 0);
  // Start where the most is waiting.
  const first = [...courses].sort((a, b) => b.due - a.due || b.fresh - a.fresh)[0];
  const waiting = due || fresh;
  const minutes = Math.max(1, Math.round((waiting * 20) / 60));
  const sub = "Try to remember the answer, then say how it went.";

  const open = (c: CardCourse) => (data?.locked ? askForPremium(...LOCKED) : router.push(`/study?course=${c.id}`));

  if (data && !courses.length) {
    return (
      <Page width="narrow">
        <PageHead title="Flashcards" backHref="/practise" />
        <Empty glyph="cards" title="No cards for your courses yet">
          They are made from course notes, then checked by a person. We will tell you when the first deck is ready.
        </Empty>
      </Page>
    );
  }

  const hero = !data ? (
    error ? null : <Skeleton className="mt-6 h-[244px] rounded-[28px] lg:h-[144px]" />
  ) : waiting && first ? (
    <section className="mt-6 flex flex-col gap-2 rounded-[28px] bg-sky p-7 text-navy lg:mt-5 lg:gap-1.5 lg:rounded-[22px] lg:p-5">
      <strong className="font-display text-[44px] leading-none lg:text-[28px]">{due ? `${due} to review` : `${fresh} new cards`}</strong>
      <span className="text-[19px] lg:text-[15px]">About {minutes} minute{minutes === 1 ? "" : "s"}</span>
      <div className="pt-4 lg:pt-2">
        <Button full className="!bg-navy !text-white lg:w-auto lg:flex-none" onClick={() => open(first)}>Start with {first.code}</Button>
      </div>
    </section>
  ) : (
    <section className="mt-6 flex flex-col gap-2 rounded-[28px] bg-raised p-7 lg:mt-5 lg:rounded-[22px] lg:p-5">
      <strong className="font-display text-[34px] leading-none lg:text-[26px]">All done for today</strong>
      <span className="text-[17px] text-ink2 lg:text-[15px]">New cards come in tomorrow morning.</span>
    </section>
  );

  const list = (
    <div className="flex flex-col pt-4 lg:pt-0">
      {!data && !error && Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="my-2 h-[68px] rounded-[16px]" />)}
      {courses.map((c, i) => (
        <Row
          key={c.id}
          lead={<CourseTile code={c.code} size={68} />}
          title={c.code}
          sub={data?.locked ? `${c.cards} cards` : cardsLine(c)}
          right={data?.locked ? <PremiumTag /> : !c.due && !c.fresh ? <span className="text-ok-text"><Icon name="check" size={20} label="Done for today" /></span> : undefined}
          onClick={() => open(c)}
          last={i === courses.length - 1}
        />
      ))}
    </div>
  );

  return (
    <Page width="wide">
      <Columns
        main={
          <>
            <PageHead title="Flashcards" sub={sub} backHref="/practise" />
            {!online && <div className="pt-4"><Banner icon="offline">You are offline. Flashcards need data.</Banner></div>}
            {error && !data && online && <div className="pt-4"><LoadError title="Flashcards did not load" message={error.message} onRetry={reload} /></div>}
            {hero}
          </>
        }
        side={list}
      />
    </Page>
  );
}
