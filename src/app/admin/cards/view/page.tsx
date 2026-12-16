"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { hasCloze } from "@/shared/cards";
import { Field, Header, Panel, Status, areaCls, inputCls } from "@/components/admin/kit";
import { KeyedBySearch } from "@/components/keyed";
import { CardFront } from "@/components/card-face";
import { Banner, Bar, Dialog, EmptyState, Pill, useToast } from "@/components/ui/kit";
import { Button } from "@/components/ui/button";
import { MathText } from "@/components/ui/math-text";
import { Icon } from "@/components/ui/icon";

type Card = { id: string; kind: "basic" | "cloze"; front: string; back: string; concept: string | null; sourcePage: number | null };
type Deck = {
  deck: { id: string; title: string; status: "processing" | "in_review" | "published" | "failed"; progress: { step: number; total: number; label: string } | null; log: string[]; error: string | null; publishedAt: string | null };
  course: { id: string; code: string; title: string };
  files: { name: string; url: string | null }[];
  cards: Card[];
};

export default function DeckPage() {
  return (
    <Suspense>
      <KeyedBySearch>
        <DeckView />
      </KeyedBySearch>
    </Suspense>
  );
}

function DeckView() {
  const id = useSearchParams().get("id") ?? "";
  const router = useRouter();
  const { data, error, reload } = useApi<Deck>(id ? `/admin/cards/${id}` : null);
  const [editing, setEditing] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<"delete" | "retry" | null>(null);
  const toast = useToast();
  const processing = data?.deck.status === "processing";

  useEffect(() => {
    if (!processing) return;
    const t = setInterval(reload, 3000);
    return () => clearInterval(t);
  }, [processing, reload]);

  if (!data) return <><Header eyebrow="Flashcards" title="Deck" /><main className="px-5 sm:px-8 lg:px-12">{error && <Banner tone="bad" icon="alert">{error.message}</Banner>}</main></>;
  const { deck, course, files, cards } = data;

  async function run(name: string, method: string, path: string, after?: (r: { told?: number }) => void) {
    setBusy(name);
    setErr(null);
    setConfirm(null);
    try {
      const r = await api<{ told?: number }>(`/admin/cards/${id}${path}`, { method });
      if (after) after(r);
      else reload();
    } catch (e) {
      setErr((e as ApiError).message);
    } finally {
      setBusy(null);
    }
  }

  const live = deck.status === "published";
  const canRetry = files.length > 0 && !deck.publishedAt && !processing;
  return (
    <>
      <Header eyebrow={`Flashcards / ${course.code}`} title={deck.title}>
        {!processing && !live && <Button kind="ghost" size="md" onClick={() => setConfirm("delete")}>Delete</Button>}
        {canRetry && <Button kind="outline" size="md" icon="refresh" loading={busy === "retry"} onClick={() => (cards.length ? setConfirm("retry") : run("retry", "POST", "/retry"))}>{deck.status === "failed" ? "Try again" : "Make again"}</Button>}
        {live ? (
          <Button kind="outline" size="md" loading={busy === "unpublish"} onClick={() => run("unpublish", "POST", "/unpublish")}>Unpublish</Button>
        ) : (
          !processing && (
            <Button size="md" disabled={!cards.length || editing != null} loading={busy === "publish"} onClick={() => run("publish", "POST", "/publish", (r) => { toast.show("Deck published", r.told ? `${r.told} student${r.told === 1 ? "" : "s"} told.` : undefined); reload(); })}>
              Publish {cards.length} card{cards.length === 1 ? "" : "s"}
            </Button>
          )
        )}
      </Header>
      <main className="grid gap-8 px-5 py-8 sm:px-8 lg:grid-cols-[1fr_300px] lg:px-12">
        <div className="flex min-w-0 flex-col gap-4">
          {err && <Banner tone="bad" icon="alert">{err}</Banner>}
          {deck.error && <Banner tone={deck.status === "failed" ? "bad" : "warn"} icon="alert">{deck.error}</Banner>}
          {processing ? (
            <Panel className="flex flex-col gap-4 p-7">
              <strong className="text-[15px]">{deck.progress?.label ?? "Getting started"}</strong>
              <Bar pct={deck.progress ? (deck.progress.step / deck.progress.total) * 100 : 0} />
              <span className="text-[13px] text-ink2">You can leave this page. The deck will be waiting for review.</span>
            </Panel>
          ) : (
            <>
              {deck.status === "in_review" && cards.length > 0 && <Banner icon="eye">Read every card before you publish. Students will learn exactly what&apos;s written here.</Banner>}
              {cards.map((c, i) =>
                editing === c.id ? (
                  <Editor key={c.id} deckId={id} card={c} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />
                ) : (
                  <Panel key={c.id} className="flex gap-4 p-5">
                    <span className="w-6 flex-none pt-0.5 font-mono text-xs text-ink3">{i + 1}</span>
                    <div className="flex min-w-0 flex-1 flex-col gap-2">
                      <span className="text-[15px] leading-relaxed font-medium"><CardFront kind={c.kind} front={c.front} shown /></span>
                      {c.back && <span className="text-[15px] leading-relaxed text-ink2"><MathText text={c.back} /></span>}
                      <span className="text-xs text-ink3">{[c.concept, c.sourcePage ? `page ${c.sourcePage}` : null].filter(Boolean).join(" · ")}</span>
                    </div>
                    <button aria-label={`Edit card ${i + 1}`} disabled={editing != null} onClick={() => setEditing(c.id)} className="flex h-10 w-10 flex-none items-center justify-center rounded-lg hover:bg-raised disabled:opacity-40"><Icon name="edit" size={18} /></button>
                    <button aria-label={`Delete card ${i + 1}`} disabled={!!busy} onClick={() => run(c.id, "DELETE", `/cards/${c.id}`)} className="flex h-10 w-10 flex-none items-center justify-center rounded-lg hover:bg-raised disabled:opacity-40"><Icon name="trash" size={18} /></button>
                  </Panel>
                ),
              )}
              {!cards.length && deck.status !== "failed" && <EmptyState glyph="layers" tone="accent" title="No cards yet">Write the first one below.</EmptyState>}
              {editing === "new" ? (
                <Editor deckId={id} card={null} onClose={() => setEditing(null)} onSaved={reload} />
              ) : (
                <Button kind="tonal" size="md" icon="plus" disabled={editing != null} onClick={() => setEditing("new")} className="self-start">Add a card</Button>
              )}
            </>
          )}
        </div>
        <Panel className="flex flex-col gap-5 self-start p-6">
          <div className="flex items-center justify-between gap-3"><span className="text-sm font-semibold">{course.code}</span><Status s={deck.status} /></div>
          {files.length > 0 && (
            <div className="flex flex-col gap-3">
              <span className="label">Material</span>
              {files.map((f) => f.url ? <a key={f.name} href={f.url} target="_blank" rel="noreferrer" className="truncate text-sm font-semibold text-accent-text">{f.name}</a> : <span key={f.name} className="truncate text-sm text-ink2">{f.name}</span>)}
            </div>
          )}
          {deck.log.length > 0 && <div className="flex flex-col gap-1.5 text-xs leading-snug text-ink2">{deck.log.map((l, i) => <span key={i}>{l}</span>)}</div>}
        </Panel>
      </main>
      <Dialog open={!!confirm} onClose={() => setConfirm(null)} label="Are you sure?">
        <strong className="font-display text-2xl leading-tight">{confirm === "delete" ? "Delete this deck?" : "Make the cards again?"}</strong>
        <span className="text-[15px] leading-relaxed text-ink2">
          {confirm === "delete"
            ? deck.publishedAt ? "The cards go for good, along with every student's progress on them." : "The cards go for good."
            : `This replaces all ${cards.length} cards, including any you've edited or added.`}
        </span>
        <Button kind="danger" full onClick={() => (confirm === "delete" ? run("delete", "DELETE", "", () => router.push("/admin/cards")) : run("retry", "POST", "/retry"))}>{confirm === "delete" ? "Delete deck" : "Replace the cards"}</Button>
        <Button kind="ghost" full onClick={() => setConfirm(null)}>Cancel</Button>
      </Dialog>
      {toast.node}
    </>
  );
}

/** Writes or fixes one card. After adding, it clears and stays open for the next. */
function Editor({ deckId, card, onClose, onSaved }: { deckId: string; card: Card | null; onClose: () => void; onSaved: () => void }) {
  const [kind, setKind] = useState<Card["kind"]>(card?.kind ?? "basic");
  const [front, setFront] = useState(card?.front ?? "");
  const [back, setBack] = useState(card?.back ?? "");
  const [concept, setConcept] = useState(card?.concept ?? "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const cloze = kind === "cloze";
  const ready = front.trim() && (cloze ? hasCloze(front) : back.trim());

  async function save() {
    setBusy(true);
    setErr(null);
    try {
      await api(`/admin/cards/${deckId}/cards${card ? `/${card.id}` : ""}`, { method: card ? "PATCH" : "POST", body: { kind, front, back, concept } });
      if (!card) {
        setFront("");
        setBack("");
      }
      onSaved();
    } catch (e) {
      setErr((e as ApiError).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel className="flex flex-col gap-5 border-accent p-6">
      <div className="flex gap-2">
        <Pill on={!cloze} onClick={() => setKind("basic")}>Question and answer</Pill>
        <Pill on={cloze} onClick={() => setKind("cloze")}>Fill the gap</Pill>
      </div>
      <Field label={cloze ? "Sentence" : "Question"} hint={cloze ? "Put the words to hide in [[double brackets]]. Use $...$ for maths." : "One fact per card. Use $...$ for maths."}>
        <textarea autoFocus value={front} onChange={(e) => setFront(e.target.value)} maxLength={1000} rows={3} placeholder={cloze ? "The [[mitochondrion]] makes most of the cell's ATP." : ""} className={areaCls} />
      </Field>
      <Field label={cloze ? "Extra note (optional)" : "Answer"}>
        <textarea value={back} onChange={(e) => setBack(e.target.value)} maxLength={1000} rows={2} className={areaCls} />
      </Field>
      <Field label="Concept (optional)"><input value={concept} onChange={(e) => setConcept(e.target.value)} maxLength={80} className={inputCls} /></Field>
      {err && <Banner tone="bad" icon="alert">{err}</Banner>}
      <div className="flex gap-3">
        <Button size="md" loading={busy} disabled={!ready} onClick={save}>{card ? "Save card" : "Add card"}</Button>
        <Button size="md" kind="ghost" onClick={onClose}>{card ? "Cancel" : "Done"}</Button>
      </div>
    </Panel>
  );
}
