"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { Field, Header, Page, Select, inputCls, useMyCourses } from "@/components/admin/kit";
import { DropZone, Note, mb } from "@/components/admin/uploads-bits";
import { Banner } from "@/components/ui/kit";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";

const MAX = 40 * 1024 * 1024;

export default function NewDeckPage() {
  return (
    <Suspense>
      <NewDeck />
    </Suspense>
  );
}

/** K20: course material in, flashcards out. With ?hand=1, an empty deck to write cards into. */
function NewDeck() {
  const router = useRouter();
  const hand = useSearchParams().get("hand") === "1";
  const { data: mine } = useMyCourses();
  const { data: config } = useApi<{ extractor: "claude" | "local" }>("/admin/uploads/config");
  const aiOff = config?.extractor === "local";
  const [picked, setCourseId] = useState("");
  const courseId = picked || mine?.courses[0]?.id || "";
  const [title, setTitle] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  function add(list: File[]) {
    const next = [...files, ...list];
    setFiles(next);
    if (!title && next[0]) setTitle(next[0].name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").slice(0, 100));
  }
  const tooBig = files.reduce((s, f) => s + f.size, 0) > MAX;
  const ready = !!courseId && title.trim().length >= 3 && !tooBig && (hand || files.length > 0);

  async function create() {
    setBusy(true);
    setErr(null);
    const fd = new FormData();
    fd.append("courseId", courseId);
    fd.append("title", title.trim());
    files.forEach((f) => fd.append("files", f));
    try {
      const r = await api<{ id: string }>("/admin/cards", { method: "POST", body: fd });
      router.push(`/admin/cards/view?id=${r.id}`);
    } catch (e) {
      const x = e as ApiError;
      setErr(x.status === 413 ? "The server turned this away as too large. Upload it a chapter at a time, or as a smaller PDF." : x.message);
      setBusy(false);
    }
  }

  return (
    <>
      <Header back={{ href: "/admin/cards", label: "Flashcards" }} title={hand ? "Write cards by hand" : "New deck"} />
      <Page>
        <div className="flex max-w-[820px] flex-col gap-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Course">
              <Select value={courseId} onChange={(e) => setCourseId(e.target.value)}>
                {!mine && <option value="">Loading</option>}
                {mine?.courses.map((c) => <option key={c.id} value={c.id}>{c.code}</option>)}
              </Select>
            </Field>
            <Field label="Deck name">
              <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={100} placeholder="Like Cell structure" className={inputCls} />
            </Field>
          </div>
          {!hand && (
            <>
              {aiOff && <Banner tone="warn" icon="info" title="AI reading is off">Notes can&apos;t be turned into cards on this server. Upload cards typed one per line as &ldquo;question :: answer&rdquo;, or write them by hand.</Banner>}
              <DropZone
                title="Drop notes here or choose them"
                sub={aiOff ? "Typed PDF, Word or text." : "PDF, Word, text or photos. About 80 typed pages, up to 40 MB."}
                accept=".pdf,.docx,.txt,image/jpeg,image/png,image/webp"
                onFiles={add}
              />
              {files.length > 0 && (
                <ul className="flex flex-col">
                  {files.map((f, i) => (
                    <li key={`${f.name}-${i}`} className="flex items-center gap-3 border-b border-line py-3 last:border-b-0">
                      <Icon name="file" size={20} />
                      <div className="flex min-w-0 flex-1 flex-col"><strong className="truncate text-[15px]">{f.name}</strong><span className="text-[13px] text-ink2">{mb(f.size)}</span></div>
                      <button type="button" onClick={() => setFiles(files.filter((_, n) => n !== i))} aria-label={`Remove ${f.name}`} className="flex h-11 w-11 items-center justify-center rounded-full text-ink2 hover:bg-raised"><Icon name="close" size={18} /></button>
                    </li>
                  ))}
                </ul>
              )}
              {tooBig && <Banner tone="bad" icon="report">Files are limited to 40 MB in total.</Banner>}
              <Note glyph="bulb">Cards use only what is in your notes. You read every card before students see it.</Note>
            </>
          )}
          {err && <Banner tone="bad" icon="report">{err}</Banner>}
          <Button size="md" className="h-12 self-start" disabled={!ready} loading={busy} working={hand ? "Making" : "Sending"} onClick={create}>{hand ? "Start the deck" : "Make cards"}</Button>
        </div>
      </Page>
    </>
  );
}
