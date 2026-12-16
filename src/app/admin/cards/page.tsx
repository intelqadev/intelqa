"use client";
import Link from "next/link";
import { useApi } from "@/lib/use-api";
import { Header, Status, ago } from "@/components/admin/kit";
import { ButtonLink } from "@/components/ui/button";
import { Banner, EmptyState } from "@/components/ui/kit";
import { Icon } from "@/components/ui/icon";

type Row = { id: string; title: string; courseCode: string; status: string; cards: number; students: number; createdBy: string | null; createdAt: string };

/** Every flashcard deck in the admin's courses. */
export default function DecksPage() {
  const { data, error } = useApi<{ decks: Row[] }>("/admin/cards");
  return (
    <>
      <Header title="Flashcards">
        <ButtonLink href="/admin/cards/new" icon="plus" size="md">New deck</ButtonLink>
      </Header>
      <p className="max-w-[640px] px-5 text-[15px] leading-relaxed text-ink2 sm:px-8 lg:px-12">
        Upload a lecture note or handout and get cards on its core concepts. Read them, fix what needs fixing, then publish. Premium students revise with them.
      </p>
      <main className="px-5 py-8 sm:px-8 lg:px-12 lg:py-10">
        {error && !data ? (
          <Banner tone="bad" icon="alert">{error.message}</Banner>
        ) : data && !data.decks.length ? (
          <div className="rounded-2xl border border-line bg-surface py-6">
            <EmptyState glyph="layers" tone="accent" title="No decks yet">Start with one chapter. Smaller decks are easier to check, and students finish them.</EmptyState>
            <div className="flex justify-center py-6"><ButtonLink href="/admin/cards/new" icon="plus" size="md">New deck</ButtonLink></div>
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-line bg-surface">
            {!data && <span className="block p-6 text-sm text-ink2">Loading…</span>}
            {data?.decks.map((d) => (
              <Link key={d.id} href={`/admin/cards/view?id=${d.id}`} className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line2 px-5 py-5 text-sm last:border-0 hover:bg-bg md:grid md:grid-cols-[2.4fr_1fr_1fr_1.2fr_1fr_40px] md:gap-5 md:px-7">
                <div className="flex w-full min-w-0 flex-col gap-1 md:w-auto">
                  <strong className="truncate text-[15px]">{d.title}</strong>
                  <span className="text-xs text-ink3">{d.courseCode}{d.createdBy ? ` · ${d.createdBy}` : ""}</span>
                </div>
                <Status s={d.status} />
                <span className="text-ink2">{d.cards} card{d.cards === 1 ? "" : "s"}</span>
                <span className="text-ink2">{d.students ? `${d.students} student${d.students === 1 ? "" : "s"}` : "Not studied yet"}</span>
                <span className="text-[13px] text-ink2">{ago(d.createdAt)}</span>
                <Icon name="chevR" size={18} color="var(--ink3)" />
              </Link>
            ))}
          </div>
        )}
      </main>
    </>
  );
}
