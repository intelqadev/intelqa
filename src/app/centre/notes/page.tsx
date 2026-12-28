"use client";
import { useState } from "react";
import { useApi } from "@/lib/use-api";
import { Banner, Dialog, Skeleton, useToast } from "@/components/ui/kit";
import { Button } from "@/components/ui/button";
import { EmptyCard, LoadError, NoteTag, PageHead, Table } from "@/components/partner/bits";
import { UploadNotes } from "@/components/partner/upload-notes";
import { dayMonth } from "@/components/partner/util";
import type { Notes } from "@/components/partner/types";

/** T16 Notes and T16b Upload notes: what the centre sent and where each one is in review. */
export default function NotesPage() {
  const { data, error, loading, reload, mutate } = useApi<Notes>("/partner/notes");
  const [open, setOpen] = useState(false);
  const toast = useToast();
  const courses = (data?.courses ?? []).map((c) => ({ id: c.id, label: c.title }));

  const upload = (
    <Button size="md" icon="plus" onClick={() => setOpen(true)} disabled={!data}>
      Upload notes
    </Button>
  );
  const head = <PageHead title="Notes" sub="Your notes become flashcards for every student on that paper" action={upload} />;

  let body;
  if (loading && !data) {
    body = (
      <div className="flex flex-col gap-4" aria-busy>
        <Skeleton className="h-[34px] rounded-[12px]" />
        {Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-4 w-full" />)}
      </div>
    );
  } else if (!data) {
    body = <LoadError error={error} onRetry={reload} what="your notes" />;
  } else if (data.notes.length === 0) {
    body = (
      <EmptyCard glyph="cards" title="No notes yet" action={<Button size="md" icon="plus" onClick={() => setOpen(true)}>Upload notes</Button>}>
        Send your class notes as PDF, Word or photos. We turn them into flashcards, a person checks every card, and then every student on that paper can use them.
      </EmptyCard>
    );
  } else {
    const back = data.notes.filter((n) => n.status === "sent_back" || n.status === "rejected" || n.status === "failed");
    body = (
      <>
        <Table head={["Notes", "Paper", "Sent", "Status"]}>
          {data.notes.map((n) => (
            <tr key={n.id}>
              <td className="font-bold">{n.title}</td>
              <td>{n.course}</td>
              <td className="whitespace-nowrap">{dayMonth(n.at)}</td>
              <td><NoteTag note={n} /></td>
            </tr>
          ))}
        </Table>
        {back.map((n) => (
          <Banner key={n.id} tone="bad" icon="report" title={n.status === "failed" ? `We couldn't read ${n.title}` : n.status === "rejected" ? `${n.title} wasn't used` : `${n.title} came back`}>
            {n.comment ?? (n.status === "failed" ? "Try a clearer scan or a PDF, then send it again." : "Send it again with the fix.")}
          </Banner>
        ))}
      </>
    );
  }

  return (
    <>
      {head}
      {data && error && <LoadError error={error} onRetry={reload} what="the latest notes" />}
      {body}
      <Dialog open={open} onClose={() => setOpen(false)} label="Upload notes">
        {courses.length === 0 ? (
          <div className="flex flex-col gap-4">
            <h2 className="font-display text-[26px] font-extrabold">Upload notes</h2>
            <p className="text-[15px] text-ink2">There are no papers open for your levels yet. Check the levels in Centre profile, or ask IntelQA.</p>
            <Button size="md" kind="secondary" onClick={() => setOpen(false)}>Close</Button>
          </div>
        ) : (
          <UploadNotes
            courses={courses}
            onCancel={() => setOpen(false)}
            onDone={(n) => {
              setOpen(false);
              mutate((d) => (d ? { ...d, notes: [n, ...d.notes] } : d));
              toast.show("Notes sent", "We'll tell you when they're live.");
            }}
          />
        )}
      </Dialog>
      {toast.node}
    </>
  );
}
