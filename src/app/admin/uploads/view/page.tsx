"use client";
import { paperLabel, type PaperKind } from "@/lib/paper-label";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { appUrl } from "@/lib/hosts";
import { Action, ErrorLine, Header, Hero, LoadError, Page, useMyCourses } from "@/components/admin/kit";
import { EXAM } from "@/components/admin/uploads-bits";
import { Banner, Dialog, Skeleton, Tag } from "@/components/ui/kit";
import { Button, ButtonLink } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";

type View = {
  course?: { code: string; title: string; kind?: PaperKind; body?: string | null } | null;
  upload: { id: string; courseId: string; status: string; session: string; examType: string; progress: { step: number; total: number; label: string } | null; log: string[]; error: string | null; createdAt: string; updatedAt: string };
  pages: { name: string; mime: string; url: string | null }[];
  paper: { id: string; status: string } | null;
};

const STEPS = ["Upload stored", "Preparing pages", "Reading questions and options", "Reading the answer key", "Drafting explanations and topics", "Checking options, numbering and repeats", "Saving drafts for review"];
const ACCEPT = ".pdf,.docx,.txt,image/jpeg,image/png,image/webp";

export default function UploadViewPage() {
  return (
    <Suspense>
      <UploadView />
    </Suspense>
  );
}

const list = (ns: number[]) => (ns.length <= 1 ? ns.join("") : `${ns.slice(0, -1).join(", ")} and ${ns.at(-1)}`);

/** K8 reading the paper, K8b upload didn't finish, and the ready / live states of one upload. */
function UploadView() {
  const id = useSearchParams().get("id") ?? "";
  const router = useRouter();
  const { data, error, reload } = useApi<View>(id ? `/admin/uploads/${id}` : null);
  const { data: config } = useApi<{ extractor: "claude" | "local" }>("/admin/uploads/config");
  const { data: mine } = useMyCourses();
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [askDelete, setAskDelete] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const fileInput = useRef<HTMLInputElement>(null);

  const status = data?.upload.status;
  useEffect(() => {
    if (status !== "processing") return;
    const t = setInterval(() => {
      setNow(Date.now());
      reload();
    }, 3000);
    return () => clearInterval(t);
  }, [status, reload]);

  if (!data) {
    return (
      <>
        <Header back={{ href: "/admin/uploads", label: "Uploads" }} title={error ? "Upload" : <Skeleton className="h-9 w-72" />} />
        <Page>{error ? <LoadError onRetry={reload} /> : <Skeleton className="h-64 w-full max-w-[520px]" />}</Page>
      </>
    );
  }

  const u = data.upload;
  const mc = mine?.courses.find((c) => c.id === u.courseId);
  const course = data.course ?? (mc ? { code: mc.code, title: mc.title, kind: mc.kind, body: mc.institution } : null);
  const title = course ? paperLabel({ ...course, session: u.session, examType: u.examType }) : `${u.session} ${EXAM(u.examType)}`;
  const back = { href: "/admin/uploads", label: "Uploads" };

  async function act(name: string, fn: () => Promise<unknown>) {
    setBusy(name);
    setErr(null);
    try {
      await fn();
      reload();
    } catch (e) {
      setErr((e as ApiError).message);
    } finally {
      setBusy(null);
    }
  }

  if (u.status === "processing") {
    const step = u.progress?.step ?? 0;
    const total = u.progress?.total ?? STEPS.length;
    // Rough estimate: AI reading takes ~25 s a page plus explanations; the built-in parser is near instant.
    const pages = data.pages.length;
    const estimateSec = config?.extractor === "local" ? 10 : 30 + pages * 37;
    const elapsed = Math.max(0, (now - Date.parse(u.createdAt)) / 1000);
    const leftMin = Math.max(1, Math.ceil((estimateSec - elapsed) / 60));
    // The pipeline label often carries the page it's on ("Reading the answer key · page 6 of 9").
    const pageNote = u.progress?.label.match(/page \d+ of \d+/i)?.[0];
    return (
      <>
        <Header back={back} title={title} sub={`${elapsed > estimateSec ? "Taking longer than usual." : `About ${leftMin} minute${leftMin === 1 ? "" : "s"} left.`} You can leave this page.`} />
        <Page>
          <div className="flex w-full max-w-[520px] flex-col gap-1">
            <div className="mb-3 h-2 w-full overflow-hidden rounded-full bg-raised2" role="progressbar" aria-valuenow={step} aria-valuemin={0} aria-valuemax={total}>
              <div className="h-full rounded-full bg-ink transition-[width] duration-300 ease-out" style={{ width: `${Math.min(100, ((step + 0.5) / total) * 100)}%` }} />
            </div>
            <ol className="flex flex-col">
              {STEPS.map((s, i) => {
                const state = i < step ? "done" : i === step ? "now" : "pending";
                return (
                  <li key={s} className="flex items-center gap-3 border-b border-line py-3.5 last:border-b-0">
                    {state === "done" ? (
                      <Icon name="check" size={20} color="var(--ok-text)" weight={2.4} label="Done" />
                    ) : state === "now" ? (
                      <Icon name="stopwatch" size={20} label="Working" />
                    ) : (
                      <span className="h-5 w-5 flex-none rounded-full border-[1.5px] border-line" aria-label="Not started" />
                    )}
                    <span className="flex-1 text-[16px] font-bold">{s}</span>
                    {state === "now" && pageNote && <span className="text-[13px] text-ink2">{pageNote.replace(/^p/, "P")}</span>}
                  </li>
                );
              })}
            </ol>
          </div>
        </Page>
      </>
    );
  }

  // What the log says each page gave ("✓ p3 · 9 questions"), for the page tiles.
  const perPage = new Map<number, number>();
  for (const l of u.log) {
    const m = l.match(/^✓ p(\d+) · (\d+) questions/);
    if (m) perPage.set(Number(m[1]), (perPage.get(Number(m[1])) ?? 0) + Number(m[2]));
  }
  const failedPages = [...new Set(u.log.filter((l) => l.startsWith("✕")).map((l) => Number(l.match(/^✕ p(\d+)/)?.[1])).filter((n) => n > 0))].sort((a, b) => a - b);
  const readCount = [...perPage.values()].reduce((a, b) => a + b, 0);
  const okPages = [...perPage.keys()].sort((a, b) => a - b);

  const replace = (files: FileList) =>
    act("replace", async () => {
      const fd = new FormData();
      Array.from(files).forEach((f) => fd.append("files", f));
      fd.append("replace", failedPages.join(","));
      await api(`/admin/uploads/${id}/pages`, { method: "POST", body: fd });
    });

  const deleteDialog = (
    <Dialog open={askDelete} onClose={() => setAskDelete(false)} label="Delete this upload?">
      <h2 className="font-display text-[26px] font-extrabold">Delete this upload?</h2>
      <p className="text-[15px] text-ink2">Its files and any questions read from it go too. This can&apos;t be undone.</p>
      <div className="flex gap-3">
        <Button kind="danger" size="md" loading={busy === "delete"} onClick={() => act("delete", async () => { await api(`/admin/uploads/${id}`, { method: "DELETE" }); router.push("/admin/uploads"); })}>Delete upload</Button>
        <Button kind="quiet" size="md" onClick={() => setAskDelete(false)}>Keep it</Button>
      </div>
    </Dialog>
  );

  if (u.status === "failed" || u.error) {
    const why = u.error ?? (failedPages.length ? `Page${failedPages.length === 1 ? "" : "s"} ${list(failedPages)} could not be read.` : "Some pages could not be read.");
    return (
      <>
        <Header back={back} title={title} />
        <Page>
          <Banner tone="bad" icon="report" title="Couldn't finish this upload">
            {readCount > 0 && okPages.length > 0 ? `We read ${readCount} questions from page${okPages.length === 1 ? "" : "s"} ${list(okPages)}. ` : ""}
            {why}
          </Banner>
          {err && <ErrorLine>{err}</ErrorLine>}
          {data.pages.length > 0 && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {data.pages.map((p, i) => {
                const n = i + 1;
                const bad = failedPages.includes(n);
                return (
                  <div key={i} className="flex flex-col gap-2.5">
                    <a
                      href={p.url ?? undefined}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={`Open page ${n}`}
                      className={`flex aspect-[6/5] items-center justify-center rounded-[18px] ${bad ? "bg-bad-tint text-bad-text" : "bg-raised text-ink"}`}
                    >
                      <Icon name={bad ? "report" : "paper"} size={26} />
                    </a>
                    <div className="flex items-center justify-between gap-2">
                      <strong className="text-[16px]">Page {n}</strong>
                      {bad ? <Tag tone="bad">Unreadable</Tag> : perPage.has(n) ? <Tag tone="ok">{perPage.get(n)} questions</Tag> : null}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          <p className="text-[14px] text-ink2">Retake unreadable pages flat, in daylight, with the whole page in view.</p>
          <div className="flex flex-wrap gap-3">
            <Button size="md" className="h-12" loading={busy === "replace"} working="Sending" onClick={() => fileInput.current?.click()}>
              {failedPages.length ? `Replace page${failedPages.length === 1 ? "" : "s"} ${list(failedPages)}` : "Add pages"}
            </Button>
            <Button kind="secondary" size="md" className="h-12" loading={busy === "retry"} working="Starting" onClick={() => act("retry", () => api(`/admin/uploads/${id}/retry`, { method: "POST" }))}>Run again</Button>
            {data.paper && readCount > 0 && <ButtonLink href={`/admin/review?paper=${data.paper.id}`} kind="secondary" size="md" className="h-12">Review the {readCount} we read</ButtonLink>}
            <Button kind="quiet" size="md" className="h-12" onClick={() => setAskDelete(true)}>Delete upload</Button>
          </div>
          <input ref={fileInput} type="file" multiple hidden accept={ACCEPT} onChange={(e) => { if (e.target.files?.length) replace(e.target.files); e.target.value = ""; }} />
        </Page>
        {deleteDialog}
      </>
    );
  }

  if (u.status === "published") {
    return (
      <>
        <Header back={back} title={title}>
          {data.paper && (
            <Button kind="secondary" size="md" className="h-12" loading={busy === "unpublish"} working="Unpublishing" onClick={() => act("unpublish", () => api(`/admin/papers/${data.paper!.id}/unpublish`, { method: "POST" }))}>
              Unpublish
            </Button>
          )}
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
                {course && <a href={appUrl("/practise")} className="flex h-12 items-center rounded-[12px] px-4 text-[15px] font-bold text-navy hover:bg-white/40">See it as a student</a>}
              </>
            }
          >
            Every student taking {course ? (course.kind === "jamb" ? `JAMB ${course.title}` : course.code) : "this course"} can practise it now.
          </Hero>
        </Page>
      </>
    );
  }

  // Read and waiting for a person to check it.
  return (
    <>
      <Header back={back} title={title}>
        <Button kind="quiet" size="md" className="h-12" onClick={() => setAskDelete(true)}>Delete upload</Button>
      </Header>
      <Page>
        {err && <ErrorLine>{err}</ErrorLine>}
        <Hero
          tone="sky"
          glyph="paper"
          title="Ready to review"
          action={data.paper ? <Action href={`/admin/review?paper=${data.paper.id}`}>Open review</Action> : undefined}
        >
          {readCount > 0 ? `${readCount} question${readCount === 1 ? "" : "s"} read. ` : ""}Nothing goes live until a person has checked every question and its answer.
        </Hero>
      </Page>
      {deleteDialog}
    </>
  );
}
