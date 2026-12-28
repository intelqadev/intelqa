"use client";
import { useApi } from "@/lib/use-api";
import { Skeleton } from "@/components/ui/kit";
import { ButtonLink } from "@/components/ui/button";
import { MathText } from "@/components/ui/math-text";
import { Empty, LoadError, Page, PageHead, Row } from "@/components/account/ui";
import type { Scorecard } from "@/components/account/types";

type Bookmark = { courseCode: string; questionId: string; courseId: string; text: string; savedAt: string; topicName?: string | null };

/** I5: a revision list for the night before, grouped by course. */
export default function Bookmarks() {
  const { data, error, reload } = useApi<{ bookmarks: Bookmark[] }>("/me/bookmarks");
  const list = data?.bookmarks ?? [];
  const groups = list.reduce<Record<string, Bookmark[]>>((acc, b) => ((acc[b.courseCode] ??= []).push(b), acc), {});
  // The empty state offers the last test's review, where the bookmark buttons are.
  const { data: card } = useApi<Scorecard>(data && !list.length ? "/me/scorecard" : null);
  const last = card?.attempts[0];

  if (data && !list.length) {
    return (
      <Page width="narrow">
        <PageHead title="Bookmarks" />
        <Empty
          glyph="bookmark"
          title="Save a question for later"
          action={<ButtonLink href={last ? `/review?id=${last.id}` : "/practise"} full className="lg:w-[168px] lg:flex-none">{last ? "Review my last test" : "Start practising"}</ButtonLink>}
        >
          Tap the bookmark on any answer and it waits for you here.
        </Empty>
      </Page>
    );
  }
  return (
    <Page width="list">
      <PageHead title="Bookmarks" />
      {error && !data && <div className="pt-5"><LoadError title="Bookmarks did not load" message={error.message} onRetry={reload} /></div>}
      {!data && !error && (
        <div className="flex flex-col gap-3 pt-6" aria-busy="true">
          <Skeleton className="h-6 w-24" />
          {Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-14" />)}
        </div>
      )}
      {Object.entries(groups).map(([code, items]) => (
        <section key={code} className="flex flex-col pt-6">
          <h2 className="pb-1 text-[21px] font-bold text-ink lg:text-[17px]">{code}</h2>
          {items.map((b, i) => (
            <Row
              key={b.questionId}
              title={<MathText text={b.text} />}
              sub={b.topicName ?? `Saved ${new Date(b.savedAt).toLocaleDateString("en-GB", { day: "numeric", month: "long" })}`}
              href={`/ask?q=${b.questionId}`}
              last={i === items.length - 1}
            />
          ))}
        </section>
      ))}
    </Page>
  );
}
