"use client";
import { useState } from "react";
import { useAuth } from "@/lib/auth";
import { useApi } from "@/lib/use-api";
import { AppBar, Sheet, Skeleton, useToast } from "@/components/ui/kit";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { LoadError, NoteTag } from "@/components/partner/bits";
import { UploadNotes } from "@/components/partner/upload-notes";
import { daysAgo, dayMonth } from "@/components/partner/util";
import type { Note, Notes } from "@/components/partner/types";

function line(n: Note) {
  if (n.status === "sent_back" || n.status === "rejected" || n.status === "failed") return n.comment ?? (n.status === "failed" ? "We couldn't read it, send it again" : "Sent back, send it again");
  if (n.status === "live" && n.cards) return `${n.course}, ${n.cards} cards`;
  const d = daysAgo(n.at);
  return `${n.course}, sent ${d === 0 ? "today" : d === 1 ? "yesterday" : dayMonth(n.at)}`;
}

/** M7: the ambassador's notes and where each is in review; upload opens in a sheet. */
export default function AmbassadorNotes() {
  const { me } = useAuth();
  const { data, error, loading, reload, mutate } = useApi<Notes>("/partner/notes");
  const [open, setOpen] = useState(false);
  const toast = useToast();
  const courses = data?.courses?.length
    ? data.courses.map((c) => ({ id: c.id, label: `${c.code}, ${c.title}` }))
    : (me?.courses ?? []).map((c) => ({ id: c.id, label: `${c.code}, ${c.title}` }));

  return (
    <>
      <AppBar title="Notes" />
      <div className="flex flex-1 flex-col px-5 pb-6">
        <h1 className="pt-3 font-display text-[36px] leading-tight font-extrabold tracking-[-0.02em] lg:text-[30px]">Your notes</h1>
        <p className="pb-5 text-[17px] leading-snug text-ink2 lg:text-[15px]">A person checks every card before students see it.</p>

        {loading && !data ? (
          <div className="flex flex-col gap-4" aria-busy>
            {Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-16 w-full rounded-[16px]" />)}
          </div>
        ) : !data ? (
          <LoadError error={error} onRetry={reload} what="your notes" />
        ) : data.notes.length === 0 ? (
          <div className="flex flex-col gap-3 py-8">
            <span className="flex h-16 w-16 items-center justify-center rounded-[16px] bg-raised">
              <Icon name="cards" size={24} />
            </span>
            <h2 className="font-display text-[26px] font-extrabold">No notes yet</h2>
            <p className="text-[16px] leading-snug text-ink2">Send good notes for one of your courses. Once a person checks them, everyone on that course gets the flashcards.</p>
          </div>
        ) : (
          <ul className="flex flex-col">
            {data.notes.map((n, i) => (
              <li key={n.id} className={`flex items-center gap-4 py-2.5 ${i ? "border-t border-line" : ""}`}>
                <span className="flex h-16 w-16 flex-none items-center justify-center rounded-[16px] bg-raised lg:h-10 lg:w-10 lg:rounded-[10px]">
                  <Icon name="cards" size={22} />
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <strong className="truncate text-[19px] lg:text-[15px]">{n.title}</strong>
                  <span className="text-[16px] leading-snug text-ink2 lg:text-[12px]">{line(n)}</span>
                </span>
                <NoteTag note={{ status: n.status, cards: null }} />
              </li>
            ))}
          </ul>
        )}

        <div className="mt-auto pt-8 lg:mt-6 lg:pt-0">
          <Button full icon="plus" onClick={() => setOpen(true)} disabled={!data} className="lg:w-auto lg:flex-none">Upload notes</Button>
        </div>
      </div>
      <Sheet open={open} onClose={() => setOpen(false)} label="Upload notes">
        {courses.length === 0 ? (
          <p className="py-4 text-[15px] text-ink2">Add your courses in Practise first, then send notes for one of them.</p>
        ) : (
          <UploadNotes
            courses={courses}
            paperLabel="Course"
            onCancel={() => setOpen(false)}
            onDone={(n) => {
              setOpen(false);
              mutate((d) => (d ? { ...d, notes: [n, ...d.notes] } : d));
              toast.show("Notes sent", "We'll tell you when they're live.");
            }}
          />
        )}
      </Sheet>
      {toast.node}
    </>
  );
}
