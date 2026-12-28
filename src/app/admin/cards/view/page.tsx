"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { hasCloze } from "@/shared/cards";
import { Cell, ErrorLine, Field, Header, Hero, LoadError, Page, Panel, Row, Table, TableSkeleton, areaCls, inputCls } from "@/components/admin/kit";
import { KeyedBySearch } from "@/components/keyed";
import { CardFront } from "@/components/card-face";
import { Banner, Bar, Dialog, Skeleton, useToast } from "@/components/ui/kit";
import { Button } from "@/components/ui/button";
import { MathText } from "@/components/ui/math-text";
import { Option } from "@/components/admin/kit";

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

  const back = { href: "/admin/cards", label: "Flashcards" };
  if (!data) {
    return (
      <>
        <Header back={back} title={error ? "Deck" : <Skeleton className="h-9 w-64" />} />
        <Page>{error ? <LoadError onRetry={reload} /> : <TableSkeleton />}</Page>
      </>
    );
  }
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
  const editingCard = editing && editing !== "new" ? cards.find((c) => c.id === editing) ?? null : null;

  return (
    <>
      <Header
        back={back}
        title={`${deck.title}, ${course.code}`}
        sub={!processing && !live && cards.length ? "Read every card before you publish. Students will learn exactly what's written here." : live ? "Live. Students revise with these cards." : undefined}
      >
        {!processing && <Button kind="secondary" size="md" className="h-12" icon="plus" onClick={() => setEditing("new")}>Add a card</Button>}
        {live ? (
          <Button kind="secondary" size="md" className="h-12" loading={busy === "unpublish"} working="Unpublishing" onClick={() => run("unpublish", "POST", "/unpublish")}>Unpublish</Button>
        ) : (
          !processing && (
            <Button size="md" className="h-12" disabled={!cards.length} loading={busy === "publish"} working="Publishing" onClick={() => run("publish", "POST", "/publish", (r) => { toast.show("Deck published", r.told ? `${r.told} student${r.told === 1 ? "" : "s"} told.` : undefined); reload(); })}>
              Publish {cards.length} card{cards.length === 1 ? "" : "s"}
            </Button>
          )
        )}
      </Header>
      <Page>
        {err && <ErrorLine>{err}</ErrorLine>}
        {deck.error && <Banner tone={deck.status === "failed" ? "bad" : "warn"} icon="report" title={deck.status === "failed" ? "These cards got stuck" : undefined}>{deck.error}</Banner>}
        {processing ? (
          <Panel title={deck.progress?.label ?? "Getting started"} className="max-w-[560px]">
            <Bar pct={deck.progress ? (deck.progress.step / deck.progress.total) * 100 : 0} />
            <p className="text-[14px] text-ink2">You can leave this page. The deck will be waiting for you to read.</p>
          </Panel>
        ) : cards.length ? (
          <Table cols={[{ label: "Front" }, { label: "Back" }, { label: "Kind" }, { label: <span className="sr-only">Edit</span> }]} minWidth={720}>
            {cards.map((c, i) => (
              <Row key={c.id} onClick={() => setEditing(c.id)} label={`Edit card ${i + 1}`}>
                <Cell strong className="max-w-[340px]"><CardFront kind={c.kind} front={c.front} shown /></Cell>
                <Cell className="max-w-[320px]">{c.back ? <MathText text={c.back} /> : "–"}</Cell>
                <Cell>{c.kind === "cloze" ? "Fill the gap" : "Question"}</Cell>
                <Cell align="right"><span className="text-[14px] font-bold">Edit</span></Cell>
              </Row>
            ))}
          </Table>
        ) : deck.status !== "failed" ? (
          <Hero glyph="cards" title="No cards yet" action={<Button size="md" className="h-12" onClick={() => setEditing("new")}>Add a card</Button>}>Write the first one.</Hero>
        ) : null}

        {!processing && (
          <div className="flex flex-wrap items-center gap-3 border-t border-line pt-5">
            {files.length > 0 && (
              <span className="mr-auto flex flex-wrap gap-x-3 gap-y-1 text-[14px] text-ink2">
                From{" "}
                {files.map((f) => f.url ? <a key={f.name} href={f.url} target="_blank" rel="noreferrer" className="font-bold text-ink underline underline-offset-2">{f.name}</a> : <span key={f.name}>{f.name}</span>)}
              </span>
            )}
            {canRetry && <Button kind="secondary" size="md" loading={busy === "retry"} working="Starting" onClick={() => (cards.length ? setConfirm("retry") : run("retry", "POST", "/retry"))}>{deck.status === "failed" ? "Try again" : "Make again"}</Button>}
            {!live && <Button kind="dangerGhost" size="md" onClick={() => setConfirm("delete")}>Delete deck</Button>}
          </div>
        )}
      </Page>

      <Dialog open={editing != null} onClose={() => setEditing(null)} label={editingCard ? "Edit card" : "Add a card"}>
        {editing != null && (
          <Editor
            key={editing}
            deckId={id}
            card={editingCard}
            onClose={() => setEditing(null)}
            onDelete={editingCard ? () => { const cid = editingCard.id; setEditing(null); run(cid, "DELETE", `/cards/${cid}`); } : undefined}
            onSaved={() => { if (editingCard) setEditing(null); reload(); }}
          />
        )}
      </Dialog>

      <Dialog open={!!confirm} onClose={() => setConfirm(null)} label="Are you sure?">
        <h2 className="font-display text-[26px] leading-tight font-extrabold">{confirm === "delete" ? "Delete this deck?" : "Make the cards again?"}</h2>
        <p className="text-[15px] leading-relaxed text-ink2">
          {confirm === "delete"
            ? deck.publishedAt ? "The cards go for good, along with every student's progress on them." : "The cards go for good."
            : `This replaces all ${cards.length} cards, including any you've edited or added.`}
        </p>
        <div className="flex gap-2">
          <Button kind="danger" size="md" onClick={() => (confirm === "delete" ? run("delete", "DELETE", "", () => router.push("/admin/cards")) : run("retry", "POST", "/retry"))}>{confirm === "delete" ? "Delete deck" : "Replace the cards"}</Button>
          <Button kind="quiet" size="md" onClick={() => setConfirm(null)}>Cancel</Button>
        </div>
      </Dialog>
      {toast.node}
    </>
  );
}

/** Writes or fixes one card. After adding, it clears and stays open for the next. */
function Editor({ deckId, card, onClose, onSaved, onDelete }: { deckId: string; card: Card | null; onClose: () => void; onSaved: () => void; onDelete?: () => void }) {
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
    <div className="flex flex-col gap-4">
      <h2 className="font-display text-[24px] font-extrabold">{card ? "Edit card" : "Add a card"}</h2>
      <div className="grid grid-cols-2 gap-2">
        <Option title="Question" chosen={!cloze} onClick={() => setKind("basic")} />
        <Option title="Fill the gap" chosen={cloze} onClick={() => setKind("cloze")} />
      </div>
      <Field label={cloze ? "Sentence" : "Question"} hint={cloze ? "Put the words to hide in [[double brackets]]. Use $...$ for maths." : "One fact per card. Use $...$ for maths."}>
        <textarea autoFocus value={front} onChange={(e) => setFront(e.target.value)} maxLength={1000} rows={2} placeholder={cloze ? "The [[mitochondrion]] makes most of the cell's ATP." : ""} className={areaCls} />
      </Field>
      <Field label={cloze ? "Extra note (optional)" : "Answer"}>
        <textarea value={back} onChange={(e) => setBack(e.target.value)} maxLength={1000} rows={2} className={areaCls} />
      </Field>
      <Field label="Concept (optional)"><input value={concept} onChange={(e) => setConcept(e.target.value)} maxLength={80} className={inputCls} /></Field>
      {err && <Banner tone="bad" icon="report">{err}</Banner>}
      <div className="flex flex-wrap gap-2">
        <Button size="md" loading={busy} working="Saving" disabled={!ready} onClick={save}>{card ? "Save card" : "Add card"}</Button>
        <Button size="md" kind="quiet" onClick={onClose}>{card ? "Cancel" : "Done"}</Button>
        {onDelete && <Button size="md" kind="dangerGhost" className="ml-auto" onClick={onDelete}>Delete</Button>}
      </div>
    </div>
  );
}
