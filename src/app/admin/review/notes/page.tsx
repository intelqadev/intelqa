"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { api } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { ErrorLine, Field, Header, LoadError, Page, TableSkeleton, areaCls, errText } from "@/components/admin/kit";
import { Dialog, EmptyState, Skeleton } from "@/components/ui/kit";
import { Button } from "@/components/ui/button";
import { MathText } from "@/components/ui/math-text";

type Card = { id: string; kind: "basic" | "cloze"; front: string; back: string; concept: string | null };
type Deck = {
  deck: { id: string; title: string; status: string; error: string | null; partnerName?: string | null; uploader?: string | null; source?: string | null; adminComment?: string | null };
  course: { id: string; code: string; title: string };
  cards: Card[];
};

export default function NotesReviewPage() {
  return (
    <Suspense>
      <NotesReview />
    </Suspense>
  );
}

/** Notes a partner sent in, made into cards: read them, fix any, then publish, send back or reject. */
function NotesReview() {
  const id = useSearchParams().get("id") ?? "";
  const router = useRouter();
  const { data, error, reload, mutate } = useApi<Deck>(id ? `/admin/cards/${id}` : null);
  const [dialog, setDialog] = useState<"back" | "reject" | null>(null);
  const [comment, setComment] = useState("");
  const [editing, setEditing] = useState<Card | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const back = { href: "/admin/review", label: "Review queue" };
  if (!data) {
    return (
      <>
        <Header back={back} title={error ? "Notes" : <Skeleton className="h-9 w-72" />} />
        <Page>{error ? <LoadError onRetry={reload} /> : <TableSkeleton rows={4} />}</Page>
      </>
    );
  }
  const from = data.deck.partnerName ?? data.deck.uploader ?? null;

  async function act(kind: "publish" | "send-back" | "reject") {
    setBusy(kind);
    setErr(null);
    try {
      await api(`/admin/notes/${id}/${kind}`, { method: "POST", body: kind === "send-back" ? { comment: comment.trim() } : undefined });
      router.push("/admin/review");
    } catch (e) {
      setErr(errText(e));
      setBusy(null);
    }
  }

  async function saveCard() {
    if (!editing) return;
    setBusy("card");
    setErr(null);
    try {
      await api(`/admin/cards/${id}/cards/${editing.id}`, { method: "PATCH", body: { kind: editing.kind, front: editing.front, back: editing.back, concept: editing.concept } });
      mutate((d) => d && { ...d, cards: d.cards.map((c) => (c.id === editing.id ? editing : c)) });
      setEditing(null);
    } catch (e) {
      setErr(errText(e));
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <Header back={back} title={`${data.deck.title}${data.course ? `, ${data.course.title}` : ""}`} sub={from ? `From ${from}` : data.course?.code}>
        <Button kind="quiet" size="md" className="h-12" onClick={() => setDialog("reject")}>Reject</Button>
        <Button kind="secondary" size="md" className="h-12" onClick={() => { setComment(""); setDialog("back"); }}>Send back</Button>
        <Button size="md" className="h-12" loading={busy === "publish"} working="Publishing" disabled={!data.cards.length} onClick={() => act("publish")}>Publish</Button>
      </Header>
      <Page>
        {err && !dialog && !editing && <ErrorLine>{err}</ErrorLine>}
        {data.deck.adminComment && <ErrorLine>Sent back before: {data.deck.adminComment}</ErrorLine>}
        {data.cards.length ? (
          <ul className="flex flex-col">
            {data.cards.map((c) => (
              <li key={c.id} className="flex items-start gap-4 border-b border-line py-3.5 last:border-b-0">
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <strong className="text-[16px] text-ink"><MathText text={c.front} /></strong>
                  {c.back && <span className="text-[14px] text-ink2"><MathText text={c.back} /></span>}
                </div>
                <button type="button" onClick={() => setEditing(c)} className="h-11 flex-none rounded-[10px] px-3 text-[14px] font-bold text-ink hover:bg-raised" aria-label={`Edit card: ${c.front.slice(0, 40)}`}>
                  Edit
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState glyph="cards" title="No cards were made">
            {data.deck.error ?? "Nothing readable came out of these notes. Send them back with a note on what to fix."}
          </EmptyState>
        )}
      </Page>

      {/* K12b */}
      <Dialog open={dialog === "back"} onClose={() => setDialog(null)} label={`Send back to ${from ?? "the partner"}`}>
        <h2 className="font-display text-[26px] leading-tight font-extrabold">Send back to {from ?? "the partner"}</h2>
        <Field label="What should they change?" hint="They will see this next to the upload.">
          <textarea autoFocus rows={3} value={comment} onChange={(e) => setComment(e.target.value)} className={areaCls} placeholder="Page 4 is cut off on the right. Please send it again." />
        </Field>
        {err && <ErrorLine>{err}</ErrorLine>}
        <div className="flex gap-2">
          <Button size="md" className="h-12" loading={busy === "send-back"} working="Sending" disabled={comment.trim().length < 3} onClick={() => act("send-back")}>Send back</Button>
          <Button kind="quiet" size="md" className="h-12" onClick={() => setDialog(null)}>Cancel</Button>
        </div>
      </Dialog>

      <Dialog open={dialog === "reject"} onClose={() => setDialog(null)} label="Reject these notes">
        <h2 className="font-display text-[26px] leading-tight font-extrabold">Reject these notes?</h2>
        <p className="text-[15px] leading-relaxed text-ink2">The cards are not published and {from ?? "the uploader"} sees them as rejected. Use Send back if they can fix them.</p>
        {err && <ErrorLine>{err}</ErrorLine>}
        <div className="flex gap-2">
          <Button kind="danger" size="md" className="h-12" loading={busy === "reject"} working="Rejecting" onClick={() => act("reject")}>Reject</Button>
          <Button kind="quiet" size="md" className="h-12" onClick={() => setDialog(null)}>Cancel</Button>
        </div>
      </Dialog>

      <Dialog open={!!editing} onClose={() => setEditing(null)} label="Edit card">
        <h2 className="font-display text-[26px] leading-tight font-extrabold">Edit card</h2>
        {editing && (
          <>
            <Field label="Front">
              <textarea rows={2} value={editing.front} onChange={(e) => setEditing({ ...editing, front: e.target.value })} className={areaCls} />
            </Field>
            <Field label="Back">
              <textarea rows={3} value={editing.back} onChange={(e) => setEditing({ ...editing, back: e.target.value })} className={areaCls} />
            </Field>
          </>
        )}
        {err && <ErrorLine>{err}</ErrorLine>}
        <div className="flex gap-2">
          <Button size="md" className="h-12" loading={busy === "card"} working="Saving" disabled={!editing?.front.trim()} onClick={saveCard}>Save</Button>
          <Button kind="quiet" size="md" className="h-12" onClick={() => setEditing(null)}>Cancel</Button>
        </div>
      </Dialog>
    </>
  );
}
