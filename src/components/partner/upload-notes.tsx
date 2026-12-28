"use client";
import { useRef, useState } from "react";
import { api } from "@/lib/api";
import { Check, Field } from "@/components/ui/form";
import { Banner } from "@/components/ui/kit";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Select } from "./controls";
import type { Note } from "./types";

const MAX = 40 * 1024 * 1024;
const ACCEPT = ".pdf,.doc,.docx,.txt,image/*,application/pdf";

/** T16b: paper, a name, the files, and the rights tick. Sent notes go to an admin's review queue. */
export function UploadNotes({ courses, onDone, onCancel, paperLabel = "Paper" }: { courses: { id: string; label: string }[]; onDone: (n: Note) => void; onCancel: () => void; paperLabel?: string }) {
  const [courseId, setCourseId] = useState(courses.length === 1 ? courses[0].id : "");
  const [title, setTitle] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [rights, setRights] = useState(false);
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const size = files.reduce((s, f) => s + f.size, 0);
  const tooBig = size > MAX;
  const ready = courseId && title.trim().length >= 2 && files.length > 0 && rights && !tooBig;

  const add = (list: FileList | null) => {
    if (!list) return;
    setFiles((f) => [...f, ...Array.from(list)].slice(0, 20));
    setError(null);
  };

  const send = async () => {
    setBusy(true);
    setError(null);
    try {
      const fd = new FormData();
      for (const f of files) fd.append("files[]", f);
      fd.append("courseId", courseId);
      fd.append("title", title.trim());
      fd.append("rights", "true");
      const n = await api<Note>("/partner/notes", { method: "POST", body: fd });
      onDone(n);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <h2 className="font-display text-[26px] leading-tight font-extrabold">Upload notes</h2>
      <Select label={paperLabel} value={courseId} onChange={setCourseId} placeholder="Pick one" options={courses.map((c) => ({ value: c.id, label: c.label }))} />
      <Field label="Name" placeholder="Consolidation, week 6" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} />
      <button
        type="button"
        onClick={() => input.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          add(e.dataTransfer.files);
        }}
        className={`flex flex-col items-center gap-1.5 rounded-[16px] border-[1.5px] border-dashed px-4 py-6 text-center transition-colors duration-[120ms] ${over ? "border-ink bg-raised" : "border-line hover:bg-raised"}`}
      >
        <Icon name="download" size={22} />
        <strong className="text-[14px]">{files.length ? `${files.length} file${files.length > 1 ? "s" : ""} chosen` : "Drop files here or choose them"}</strong>
        <span className={`text-[12px] ${tooBig ? "font-bold text-bad-text" : "text-ink3"}`}>
          {tooBig ? "That's over 40 MB. Leave some files out." : files.length ? files.map((f) => f.name).join(", ") : "PDF, Word, text or photos. Up to 40 MB."}
        </span>
      </button>
      <input ref={input} type="file" multiple accept={ACCEPT} className="hidden" onChange={(e) => add(e.target.files)} />
      <Check title="We wrote these notes, or have the right to share them" on={rights} onChange={setRights} />
      {error && <Banner tone="bad" icon="report">{error}</Banner>}
      <div className="flex items-center gap-2">
        <Button size="md" disabled={!ready} loading={busy} working="Sending" onClick={send}>Send for review</Button>
        <Button size="md" kind="quiet" onClick={onCancel}>Cancel</Button>
      </div>
    </div>
  );
}
