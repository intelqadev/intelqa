"use client";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { Field, Header, Panel, inputCls, useMyCourses } from "@/components/admin/kit";
import { Banner } from "@/components/ui/kit";
import { Button, ButtonLink } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";

const MAX = 40 * 1024 * 1024;

/** Course material in, flashcards out. */
export default function NewDeck() {
  const router = useRouter();
  const { data: mine } = useMyCourses();
  const { data: config } = useApi<{ extractor: "claude" | "local" }>("/admin/uploads/config");
  const aiOff = config?.extractor === "local";
  const [courseId, setCourseId] = useState("");
  const [title, setTitle] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  function add(list: FileList) {
    const next = [...files, ...Array.from(list)];
    setFiles(next);
    if (!title && next[0]) setTitle(next[0].name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").slice(0, 100));
  }
  const tooBig = files.reduce((s, f) => s + f.size, 0) > MAX;
  const ready = !!courseId && title.trim().length >= 3 && !tooBig;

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
      <Header eyebrow="Flashcards / New" title="New deck">
        <ButtonLink href="/admin/cards" kind="outline" size="md">Cancel</ButtonLink>
        <Button size="md" disabled={!ready} loading={busy} onClick={create}>{files.length ? "Make cards" : "Write cards by hand"}</Button>
      </Header>
      <main className="grid gap-8 px-5 py-8 sm:px-8 lg:grid-cols-[1.1fr_1fr] lg:px-12 lg:py-12">
        <div className="flex min-w-0 flex-col gap-5">
          {err && <Banner tone="bad" icon="alert">{err}</Banner>}
          {tooBig && <Banner tone="bad" icon="alert">Files are limited to 40 MB in total.</Banner>}
          {aiOff && <Banner tone="warn" icon="info">AI reading is off (no ANTHROPIC_API_KEY), so notes can&apos;t be turned into cards. You can upload cards typed one per line as &ldquo;question :: answer&rdquo;, or write them by hand.</Banner>}
          <button
            onClick={() => input.current?.click()}
            onDragOver={(e) => { e.preventDefault(); setOver(true); }}
            onDragLeave={() => setOver(false)}
            onDrop={(e) => { e.preventDefault(); setOver(false); add(e.dataTransfer.files); }}
            className={`flex h-[170px] flex-col items-center justify-center gap-3 rounded-[18px] border-2 border-dashed px-4 text-center ${over ? "border-accent bg-accent-tint" : "border-accent/60 bg-accent-tint/60"}`}
          >
            <Icon name="upload" size={28} color="var(--accent-text)" />
            <strong className="text-[15px] text-accent-text">Drop the course material or browse</strong>
            <span className="text-[13px] text-ink2">{aiOff ? "Typed PDF, DOCX or TXT" : "PDF, DOCX, TXT or photos · up to about 80 typed pages"}</span>
          </button>
          <input ref={input} type="file" multiple hidden accept=".pdf,.docx,.txt,image/jpeg,image/png,image/webp" onChange={(e) => { if (e.target.files) add(e.target.files); e.target.value = ""; }} />
          {files.map((f, i) => (
            <div key={`${f.name}-${i}`} className="flex items-center gap-3 rounded-[14px] border border-line bg-surface px-5 py-4">
              <Icon name="file" size={20} color="var(--ink2)" />
              <span className="min-w-0 flex-1 truncate text-sm font-semibold">{f.name}</span>
              <span className="text-xs text-ink3">{(f.size / 1024 / 1024).toFixed(1)} MB</span>
              <button onClick={() => setFiles(files.filter((_, n) => n !== i))} aria-label={`Remove ${f.name}`}><Icon name="trash" size={18} color="var(--ink3)" /></button>
            </div>
          ))}
        </div>
        <Panel className="flex min-w-0 flex-col gap-5 self-start p-6 lg:p-8">
          <Field label="Course">
            <select value={courseId} onChange={(e) => setCourseId(e.target.value)} className={inputCls}>
              <option value="">Choose a course</option>
              {mine?.courses.map((c) => <option key={c.id} value={c.id}>{c.institution} · {c.code} · {c.title}</option>)}
            </select>
          </Field>
          <Field label="Deck name" hint="Students see this. Name the topic, like “Cell structure”.">
            <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={100} className={inputCls} />
          </Field>
        </Panel>
      </main>
    </>
  );
}
