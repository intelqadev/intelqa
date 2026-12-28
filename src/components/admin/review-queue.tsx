"use client";
import { useEffect, useState } from "react";
import { ApiError, api } from "@/lib/api";
import { Action, Cell, Filters, Header, Hero, LoadError, Page, Row, Table, TableSkeleton, waited } from "./kit";

type PaperItem = {
  id: string;
  courseCode: string;
  session: string;
  examType: string;
  uploadedBy: string;
  createdAt: string;
  paperId: string | null;
  /** Newer servers send these; older ones don't. */
  questions?: number;
  flagged?: number;
};
type NoteItem = { id: string; title: string; course: string; uploader: string; source: "admin" | "centre" | "ambassador"; cards: number; dupesRemoved: number; at: string };
type Queue = { papers: PaperItem[]; notes: NoteItem[] };

const EXAM: Record<string, string> = { exam: "exam", test: "CA", post_utme: "Post-UTME" };

/** The queue, from the contract endpoint; servers without it fall back to the in-review uploads. */
async function loadQueue(): Promise<Queue> {
  try {
    return await api<Queue>("/admin/review-queue");
  } catch (e) {
    if (!(e instanceof ApiError) || e.status !== 404) throw e;
    const { uploads } = await api<{ uploads: PaperItem[] }>("/admin/uploads?status=in_review");
    return { papers: uploads, notes: [] };
  }
}

type QRow = { key: string; item: string; from: string; inside: string; at: string; href: string };

/** K12: papers and partner notes waiting for a person, oldest first. */
export function ReviewQueue() {
  const [tick, setTick] = useState(0);
  // Fetched by hand so the fallback can run; `tick` reloads.
  const { data, error } = useQueue(tick);
  const [tab, setTab] = useState<"all" | "papers" | "notes">("all");

  const header = <Header title="Review queue" sub={data && (data.papers.length || data.notes.length) ? "Oldest first" : undefined} />;
  if (!data) {
    return (
      <>
        {header}
        <Page>{error ? <LoadError onRetry={() => setTick((t) => t + 1)} /> : <TableSkeleton rows={4} />}</Page>
      </>
    );
  }

  const papers: QRow[] = data.papers.map((p) => ({
    key: `p${p.id}`,
    item: `${p.courseCode}, ${p.session} ${EXAM[p.examType] ?? "exam"}`,
    from: p.uploadedBy,
    inside: p.questions != null ? `${p.questions} questions, ${p.flagged ? `${p.flagged} flagged` : "none flagged"}` : "Questions to check",
    at: p.createdAt,
    href: p.paperId ? `/admin/review?paper=${p.paperId}` : `/admin/uploads/view?id=${p.id}`,
  }));
  const notes: QRow[] = data.notes.map((n) => ({
    key: `n${n.id}`,
    item: `${n.title}${n.course ? `, ${n.course}` : ""}`,
    from: n.source === "admin" ? n.uploader : `${n.uploader}, ${n.source}`,
    inside: `${n.cards} cards${n.dupesRemoved ? `, ${n.dupesRemoved} repeat${n.dupesRemoved === 1 ? "" : "s"} removed` : ""}`,
    at: n.at,
    href: `/admin/review/notes?id=${n.id}`,
  }));
  const all = [...papers, ...notes].sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());
  const shown = tab === "papers" ? papers : tab === "notes" ? notes : all;

  if (!all.length) {
    return (
      <>
        {header}
        <Page>
          <Hero glyph="check" title="Nothing to review" action={<Action href="/admin/uploads/new">Upload a paper</Action>}>
            New papers and partner notes land here, oldest first.
          </Hero>
        </Page>
      </>
    );
  }

  return (
    <>
      {header}
      <Page>
        <Filters
          value={tab}
          onChange={setTab}
          options={[
            { value: "all", label: `All, ${all.length}` },
            { value: "papers", label: `Papers, ${papers.length}` },
            { value: "notes", label: `Notes from partners, ${notes.length}` },
          ]}
        />
        {shown.length ? (
          <Table cols={[{ label: "Item" }, { label: "From" }, { label: "What is inside" }, { label: "Waiting" }, { label: <span className="sr-only">Open</span> }]}>
            {[...shown].sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime()).map((r) => (
              <Row key={r.key} href={r.href} label={`Review ${r.item}`}>
                <Cell strong>{r.item}</Cell>
                <Cell>{r.from}</Cell>
                <Cell>{r.inside}</Cell>
                <Cell>{waited(r.at)}</Cell>
                <Cell align="right" strong className="text-[14px]">Review</Cell>
              </Row>
            ))}
          </Table>
        ) : (
          <p className="py-6 text-[15px] text-ink2">{tab === "notes" ? "No notes from partners are waiting." : "No papers are waiting."}</p>
        )}
      </Page>
    </>
  );
}

function useQueue(tick: number) {
  const [state, setState] = useState<{ tick: number; data: Queue | null; error: unknown }>({ tick: -1, data: null, error: null });
  useEffect(() => {
    let off = false;
    loadQueue().then(
      (data) => !off && setState({ tick, data, error: null }),
      (error) => !off && setState((s) => ({ tick, data: s.data, error })),
    );
    return () => {
      off = true;
    };
  }, [tick]);
  return { data: state.data, error: state.tick === tick ? state.error : null };
}
