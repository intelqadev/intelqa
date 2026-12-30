"use client";
import { useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { Action, ErrorLine, Facts, Filters, Header, Hero, LoadError, Page, Stat, Stats } from "@/components/admin/kit";
import { ReviewQueue } from "@/components/admin/review-queue";
import { paperLabel, type PaperKind } from "@/lib/paper-label";
import { appUrl } from "@/lib/hosts";
import { QuestionEditor, type AdminQuestion } from "@/components/admin/question-editor";
import { CropModal } from "@/components/admin/crop";
import { Banner, Dialog, Skeleton, Tag } from "@/components/ui/kit";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";

type RQ = AdminQuestion & { position: number; topicName: string | null; state: "flagged" | "unreviewed" | "approved" };
type ReviewData = {
  paper: { id: string; courseId: string; session: string; examType: string; timeLimitMin: number; optionCount: number; negativeMark: number; status: string; uploadId: string | null };
  course: { id: string; code: string; title: string; kind?: PaperKind; body?: string | null };
  upload: { id: string; status: string; error: string | null; createdAt: string } | null;
  counts: { total: number; flagged: number; unreviewed: number; approved: number; verified: number; repeats: number };
  topics: { id: string; name: string }[];
  questions: RQ[];
};
type Pages = { pages: { name: string; mime: string; url: string | null }[] };

export default function ReviewPage() {
  return (
    <Suspense>
      <Review />
    </Suspense>
  );
}

/**
 * Typed originals (DOCX/TXT) shown as text, with the selected question highlighted and
 * scrolled into view, so typed papers get the same side-by-side check as scans.
 */
function SourceText({ uploadId, index, url, find, number }: { uploadId: string; index: number; url: string; find: string | null; number: number | null }) {
  const { data, error } = useApi<{ text: string }>(`/admin/uploads/${uploadId}/text/${index}`);
  if (error) return <a href={url} className="text-[14px] font-bold text-ink underline" target="_blank" rel="noreferrer">Open the original document</a>;
  if (!data) return <Skeleton className="h-64 w-full" />;
  // Find the question by its first words; fall back to its number.
  const text = data.text;
  const probe = find?.replace(/\$[^$]*\$/g, "").trim().slice(0, 40) ?? "";
  let at = probe.length > 8 ? text.indexOf(probe) : -1;
  if (at < 0 && number != null) {
    const m = new RegExp(`(^|\\n)\\s*(?:Q(?:uestion)?\\s*\\.?\\s*)?${number}\\s*[.):\\-]`, "i").exec(text);
    if (m) at = m.index + m[1].length;
  }
  // Highlight up to the next blank line or the next question number.
  let end = at;
  if (at >= 0) {
    const rest = text.slice(at);
    const next = /\n\s*\n|\n\s*(?:Q(?:uestion)?\s*\.?\s*)?\d{1,3}\s*[.):-]\s/.exec(rest.slice(1));
    end = at + 1 + (next ? next.index : rest.length - 1);
  }
  return (
    <pre className="h-full w-full overflow-auto rounded-[12px] bg-surface p-6 font-sans text-[14px] leading-relaxed whitespace-pre-wrap text-ink">
      {at < 0 ? text : (
        <>
          {text.slice(0, at)}
          <mark ref={(el) => el?.scrollIntoView({ block: "center" })} className="rounded bg-sky text-navy">{text.slice(at, end)}</mark>
          {text.slice(end)}
        </>
      )}
    </pre>
  );
}

/** K12 queue without a paper; K9–K11 for one paper. */
function Review() {
  const paperId = useSearchParams().get("paper") ?? "";
  if (!paperId) return <ReviewQueue />;
  return <PaperReview paperId={paperId} />;
}

function PaperReview({ paperId }: { paperId: string }) {
  const { data, error: loadErr, reload, mutate } = useApi<ReviewData>(paperId ? `/admin/papers/${paperId}` : null);
  const { data: src } = useApi<Pages>(data?.paper.uploadId ? `/admin/uploads/${data.paper.uploadId}` : null);
  const [filterPick, setFilter] = useState<"flagged" | "unreviewed" | "approved" | "all" | null>(null);
  const [picked, setSelected] = useState<string | null | undefined>(undefined);
  const [pagePick, setPagePick] = useState<{ q: string | null; page: number } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [crop, setCrop] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [published, setPublished] = useState<{ questions: number; studentsToNotify: number; minutesFromUpload: number | null } | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  // Flagged first; when nothing is flagged, start on what's left to review.
  const filter = filterPick ?? (!data || data.counts.flagged ? "flagged" : data.counts.unreviewed ? "unreviewed" : "all");
  const list = useMemo(() => (data?.questions ?? []).filter((q) => filter === "all" || q.state === filter), [data, filter]);
  const selected = picked === undefined ? (list[0]?.id ?? null) : picked;
  const q = data?.questions.find((x) => x.id === selected) ?? null;
  // The scan follows the selected question unless the admin pages through it by hand.
  const autoPage = q?.sourcePage && src?.pages.length ? Math.min(src.pages.length - 1, q.sourcePage - 1) : 0;
  const page = pagePick && pagePick.q === selected ? pagePick.page : autoPage;
  const setPage = (p: number) => setPagePick({ q: selected, page: p });

  const back = { href: "/admin/review", label: "Review queue" };
  if (!data) {
    return (
      <>
        <Header back={back} title={loadErr ? "Review" : <Skeleton className="h-9 w-80" />} />
        <Page>
          {loadErr ? <LoadError onRetry={reload} /> : (
            <div className="grid gap-5 lg:grid-cols-2"><Skeleton className="h-[480px] w-full rounded-[24px]" /><Skeleton className="h-[480px] w-full rounded-[24px]" /></div>
          )}
        </Page>
      </>
    );
  }
  const pageFile = src?.pages[page];
  const allApproved = data.counts.approved === data.counts.total && data.counts.total > 0;
  const title = paperLabel({ ...data.course, session: data.paper.session, examType: data.paper.examType });
  const at = list.findIndex((x) => x.id === selected);
  const step = (d: 1 | -1) => {
    const next = list[at + d];
    if (next) setSelected(next.id);
  };

  function onSaved(updated: AdminQuestion, approved: boolean) {
    mutate((d) => {
      if (!d) return d;
      const questions = d.questions.map((x) => (x.id === updated.id ? { ...x, ...updated, state: updated.status === "approved" ? "approved" : updated.flags.length ? "flagged" : "unreviewed" } as RQ : x));
      const counts = {
        ...d.counts,
        flagged: questions.filter((x) => x.state === "flagged").length,
        unreviewed: questions.filter((x) => x.state === "unreviewed").length,
        approved: questions.filter((x) => x.state === "approved").length,
        verified: questions.filter((x) => x.answerVerified).length,
      };
      return { ...d, questions, counts };
    });
    if (approved) {
      const idx = list.findIndex((x) => x.id === updated.id);
      const next = list.slice(idx + 1).find((x) => x.state !== "approved") ?? list.find((x) => x.state !== "approved" && x.id !== updated.id);
      setSelected(next?.id ?? null);
    }
  }

  async function act(fn: () => Promise<unknown>) {
    setBusy(true);
    setErr(null);
    try {
      await fn();
    } catch (e) {
      setErr((e as ApiError).message);
    } finally {
      setBusy(false);
    }
  }

  // K11
  if (published) {
    return (
      <>
        <Header back={{ href: "/admin/uploads", label: "Uploads" }} title={title}>
          <Button
            kind="secondary"
            size="md"
            className="h-12"
            loading={busy}
            working="Unpublishing"
            onClick={() => act(async () => { await api(`/admin/papers/${paperId}/unpublish`, { method: "POST" }); setPublished(null); reload(); })}
          >
            Unpublish
          </Button>
        </Header>
        <Page>
          {err && <ErrorLine>{err}</ErrorLine>}
          <Hero
            tone="sky"
            glyph="check"
            title="It is live"
            action={
              <>
                <Action href="/admin/uploads/new">Upload another</Action>
                <a href={appUrl("/practise")} className="flex h-12 items-center rounded-[12px] px-4 text-[15px] font-bold text-navy hover:bg-white/40">See it as a student</a>
              </>
            }
          >
            {published.minutesFromUpload != null ? `${published.minutesFromUpload} minute${published.minutesFromUpload === 1 ? "" : "s"} from upload to publish. ` : ""}
            {published.studentsToNotify.toLocaleString()} student{published.studentsToNotify === 1 ? " was" : "s were"} told.
          </Hero>
        </Page>
      </>
    );
  }

  const live = data.paper.status === "published";
  const pages = src?.pages.length ?? 0;
  const qNumber = q ? q.sourceNumber ?? q.position + 1 : null;

  return (
    <>
      <Header back={back} title={title} sub={`${data.counts.approved} of ${data.counts.total} approved`}>
        {live ? (
          <Tag tone="ok">Live</Tag>
        ) : (
          <>
            <Button
              kind="secondary"
              size="md"
              className="h-12"
              disabled={data.counts.flagged > 0 || data.counts.unreviewed === 0}
              loading={busy}
              working="Approving"
              title={data.counts.flagged > 0 ? `Clear the ${data.counts.flagged} flagged first` : undefined}
              onClick={() => act(async () => { await api(`/admin/papers/${paperId}/approve-clean`, { method: "POST" }); reload(); })}
            >
              Approve {data.counts.unreviewed} clean
            </Button>
            <Button size="md" className="h-12" disabled={!allApproved} onClick={() => setConfirm(true)}>Publish</Button>
          </>
        )}
      </Header>
      <Page>
        {err && <ErrorLine>{err}</ErrorLine>}
        {data.upload?.error && <Banner tone="warn" icon="report" title="Some of this paper didn't read cleanly">{data.upload.error}. Check the numbering for gaps.</Banner>}
        {allApproved && (
          <Stats cols={3}>
            <Stat label="Approved" value={data.counts.approved} />
            <Stat label="Verified" value={data.counts.verified} />
            <Stat label="Repeats" value={data.counts.repeats} />
          </Stats>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          {pages > 0 ? (
            <div className="flex flex-wrap gap-2" role="group" aria-label="Pages of the original">
              {src!.pages.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  aria-pressed={page === i}
                  onClick={() => setPage(i)}
                  className={`h-10 min-w-10 rounded-[12px] px-3 text-[14px] font-bold transition-colors duration-[120ms] ${page === i ? "bg-chip text-on-chip" : "bg-raised text-ink hover:bg-raised2"}`}
                >
                  {i === 0 ? "Page 1" : i + 1}
                </button>
              ))}
            </div>
          ) : <span />}
          <Filters
            value={filter}
            onChange={(v) => { setFilter(v); setSelected(undefined); }}
            options={[
              { value: "flagged", label: `Flagged, ${data.counts.flagged}` },
              { value: "unreviewed", label: `Not reviewed, ${data.counts.unreviewed}` },
              { value: "approved", label: `Approved, ${data.counts.approved}` },
              { value: "all", label: "All" },
            ]}
          />
        </div>

        <div className="grid items-start gap-5 lg:grid-cols-[1fr_1.05fr] lg:gap-6">
          {/* The original, with a box on each question read from it. */}
          <section className="flex min-w-0 flex-col gap-3 rounded-[24px] bg-raised p-4 lg:sticky lg:top-4 lg:max-h-[calc(100dvh-32px)] lg:p-5" aria-label="Original paper">
            <div className="flex items-center gap-1 text-[14px] text-ink2">
              {q?.sourcePage ? <span>Question {q.sourceNumber} is on page {q.sourcePage}</span> : <span>{data.paper.uploadId ? `Page ${page + 1}` : "Typed or imported questions"}</span>}
              <span className="flex-1" />
              <button type="button" aria-label="Zoom out" onClick={() => setZoom(Math.max(0.5, zoom - 0.1))} className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-raised2"><Icon name="minus" size={16} /></button>
              <span className="w-11 text-center tabular">{Math.round(zoom * 100)}%</span>
              <button type="button" aria-label="Zoom in" onClick={() => setZoom(Math.min(3, zoom + 0.1))} className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-raised2"><Icon name="plus" size={16} /></button>
            </div>
            <div className="min-h-[320px] flex-1 overflow-auto rounded-[14px] lg:min-h-0">
              {pageFile?.url ? (
                pageFile.mime.startsWith("image/") ? (
                  <div className="relative mx-auto" style={{ width: `${zoom * 100}%` }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={pageFile.url} alt={`Page ${page + 1} of the original`} className="block w-full rounded-[10px] bg-white" />
                    {data.questions
                      .filter((x) => x.sourcePage === page + 1 && x.sourceBox)
                      .map((x) => {
                        const b = x.sourceBox!;
                        const on = x.id === selected;
                        return (
                          <button
                            key={x.id}
                            type="button"
                            onClick={() => { setSelected(x.id); setFilter("all"); }}
                            aria-label={`Question ${x.sourceNumber ?? x.position + 1}`}
                            aria-pressed={on}
                            className={`absolute rounded-[8px] ${on ? "border-2 border-ink bg-sky/15" : "border border-dashed border-ink/30 hover:border-ink/60"}`}
                            style={{ left: `${b.x * 100}%`, top: `${b.y * 100}%`, width: `${b.w * 100}%`, height: `${b.h * 100}%` }}
                          />
                        );
                      })}
                  </div>
                ) : pageFile.mime === "application/pdf" ? (
                  <iframe src={`${pageFile.url}#page=${q?.sourcePage ?? 1}`} title="Original PDF" className="h-[70vh] w-full rounded-[10px] bg-white" />
                ) : (
                  <SourceText uploadId={data.paper.uploadId!} index={page} url={pageFile.url} find={q?.text ?? null} number={q?.sourceNumber ?? null} />
                )
              ) : data.paper.uploadId ? (
                <Skeleton className="h-[420px] w-full" />
              ) : (
                <p className="p-4 text-[14px] text-ink2">There is no original file for these questions.</p>
              )}
            </div>
          </section>

          {/* The question read from it. */}
          <section className="flex min-w-0 flex-col gap-4 rounded-[24px] border-[1.5px] border-line bg-surface p-5 lg:p-6" aria-label="Question">
            {q ? (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="mr-auto text-[20px] font-bold">Question {qNumber}</h2>
                  {!q.answerVerified && q.status !== "approved" && <Tag tone="warn">Unverified</Tag>}
                  {q.repeatOfId && <Tag tone="sky">Repeat</Tag>}
                  {q.flags.map((f) => <Tag key={f} tone="bad">{f}</Tag>)}
                  {q.state === "approved" && <Tag tone="ok">Approved</Tag>}
                  <span className="flex">
                    <button type="button" aria-label="Previous question" disabled={at <= 0} onClick={() => step(-1)} className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-raised disabled:text-ink4"><Icon name="chevL" size={18} /></button>
                    <button type="button" aria-label="Next question" disabled={at < 0 || at >= list.length - 1} onClick={() => step(1)} className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-raised disabled:text-ink4"><Icon name="chevR" size={18} /></button>
                  </span>
                </div>
                {q.repeatOfId && (
                  <div className="flex flex-wrap items-center gap-3 rounded-[14px] bg-sky-tint px-4 py-3 text-[14px] text-ink">
                    <Icon name="copy" size={18} />
                    <span className="min-w-0 flex-1 basis-[200px]">Looks like a repeat from another year. Linked repeats show students what examiners like.</span>
                    <Button kind="quiet" size="sm" onClick={() => act(async () => { const r = await api<{ question: AdminQuestion }>(`/admin/questions/${q.id}`, { method: "PATCH", body: { repeatOfId: null } }); onSaved(r.question, false); })}>Not the same</Button>
                  </div>
                )}
                <QuestionEditor key={q.id} q={q} topics={data.topics} onSaved={onSaved} onCrop={() => setCrop(true)} onSkip={at < list.length - 1 ? () => step(1) : undefined} />
              </>
            ) : (
              <div className="flex flex-col items-start gap-3 py-6">
                <span className="flex h-11 w-11 items-center justify-center rounded-[12px] bg-raised"><Icon name="check" size={22} /></span>
                <strong className="text-[18px]">{list.length ? "Pick a question" : "Nothing in this filter"}</strong>
                <span className="text-[15px] text-ink2">{list.length ? "Tap a box on the page, or use the arrows." : allApproved && !live ? "Every question is approved. Publish when you are ready." : "Try another filter."}</span>
                {list.length > 0 && <Button size="md" onClick={() => setSelected(list[0].id)}>Open the first</Button>}
              </div>
            )}
          </section>
        </div>
      </Page>

      {crop && q && (
        <CropModal
          src={pageFile?.mime.startsWith("image/") ? pageFile.url : null}
          onClose={() => setCrop(false)}
          onSave={async (blob, alt) => {
            const fd = new FormData();
            fd.append("file", blob, "figure.png");
            fd.append("alt", alt);
            await api(`/admin/questions/${q.id}/image`, { method: "POST", body: fd });
            reload();
          }}
        />
      )}

      {/* K10 */}
      <Dialog open={confirm} onClose={() => setConfirm(false)} label="Publish this paper?">
        <h2 className="font-display text-[28px] leading-tight font-extrabold">Publish this paper?</h2>
        <Facts
          rows={[
            ["Questions approved", data.counts.approved],
            ["Answers verified", data.counts.verified],
            ["Repeats from other years", data.counts.repeats],
            ["Format", `${data.paper.timeLimitMin} min, ${data.paper.optionCount === 5 ? "A to E" : "A to D"}${data.paper.negativeMark ? `, −${data.paper.negativeMark}` : ""}`],
          ]}
        />
        <p className="text-[14px] text-ink2">Every student taking {data.course.code} will be told.</p>
        {err && <span className="text-[14px] font-semibold text-bad-text" role="alert">{err}</span>}
        <div className="flex gap-2">
          <Button size="md" loading={busy} working="Publishing" onClick={() => act(async () => { const r = await api<{ questions: number; studentsToNotify: number; minutesFromUpload: number | null }>(`/admin/papers/${paperId}/publish`, { method: "POST" }); setConfirm(false); setPublished(r); })}>Publish</Button>
          <Button kind="quiet" size="md" onClick={() => setConfirm(false)}>Not yet</Button>
        </div>
      </Dialog>
    </>
  );
}
