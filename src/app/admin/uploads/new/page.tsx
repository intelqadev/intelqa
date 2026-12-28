"use client";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { api, ApiError } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { Field, Header, Page as Column, Panel, Select, inputCls, useMyCourses } from "@/components/admin/kit";
import { DropZone, mb } from "@/components/admin/uploads-bits";
import { Banner, Tag } from "@/components/ui/kit";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";

type Page = { id: string; file: File; url: string | null; hash: string; blur: number | null };

const ACCEPT = ".pdf,.docx,.txt,image/jpeg,image/png,image/webp";

type Config = { storage: "supabase" | "local"; extractor: "claude" | "local" };
const isImage = (f: File) => f.type.startsWith("image/") || /\.(jpe?g|png|webp|hei[cf])$/i.test(f.name);
const MAX = 40 * 1024 * 1024;

function sessions(extra?: string) {
  const y = new Date().getFullYear();
  const list = Array.from({ length: 12 }, (_, i) => `${y - i}/${y - i + 1}`);
  return extra && !list.includes(extra) ? [...list, extra].sort().reverse() : list;
}

type Detected = { courseCodes: string[]; session: string | null; semester: 1 | 2 | null; examType: "exam" | "test" | "post_utme" | null };
const code = (s: string) => s.replace(/\s+/g, "").toUpperCase();

async function sha(file: File) {
  const buf = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  return [...new Uint8Array(buf)].slice(0, 12).map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Variance of the Laplacian on a small greyscale copy. Low values mean a blurry photo. */
async function blurScore(file: File): Promise<number | null> {
  if (!file.type.startsWith("image/")) return null;
  try {
    const bmp = await createImageBitmap(file);
    const w = 320, h = Math.round((bmp.height / bmp.width) * 320);
    const c = new OffscreenCanvas(w, h);
    const ctx = c.getContext("2d")!;
    ctx.drawImage(bmp, 0, 0, w, h);
    const { data } = ctx.getImageData(0, 0, w, h);
    const g = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) g[i] = 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2];
    let sum = 0, sum2 = 0, n = 0;
    for (let y = 1; y < h - 1; y++)
      for (let x = 1; x < w - 1; x++) {
        const i = y * w + x;
        const v = 4 * g[i] - g[i - 1] - g[i + 1] - g[i - w] - g[i + w];
        sum += v; sum2 += v * v; n++;
      }
    const mean = sum / n;
    return sum2 / n - mean * mean;
  } catch {
    return null;
  }
}

const BLURRY = 35;

/** K6 New upload, K7 upload problems. */
export default function NewUpload() {
  const router = useRouter();
  const { data: mine } = useMyCourses();
  const { data: config } = useApi<Config>("/admin/uploads/config");
  const aiOff = config?.extractor === "local";
  const [pages, setPages] = useState<Page[]>([]);
  const [key, setKey] = useState<File | null>(null);
  const [courseId, setCourseId] = useState("");
  const [session, setSession] = useState("");
  const [semester, setSemester] = useState("1");
  const [examType, setExamType] = useState("exam");
  const [timeLimit, setTimeLimit] = useState("60");
  const [optionCount, setOptionCount] = useState(4);
  const [penalty, setPenalty] = useState("0");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [drag, setDrag] = useState<number | null>(null);
  const [filled, setFilled] = useState<string[]>([]);
  const [noteOpen, setNoteOpen] = useState(false);
  const [notFound, setNotFound] = useState<string | null>(null);
  const swap = useRef<HTMLInputElement>(null);
  const [swapAt, setSwapAt] = useState<number | null>(null);
  const keyInput = useRef<HTMLInputElement>(null);

  /** Fills empty fields from the paper's name and header ("GST 111 … 2019/2020 First Semester"). */
  async function detect(f: File) {
    const fd = new FormData();
    fd.append("file", f);
    const d = await api<Detected>("/admin/uploads/detect", { method: "POST", body: fd }).catch(() => null);
    if (!d) return;
    const got: string[] = [];
    const course = mine?.courses.find((c) => d.courseCodes.some((k) => code(k) === code(c.code)));
    if (course && !courseId) {
      pickCourse(course.id);
      got.push(`course ${course.code}`);
    }
    setNotFound(!course && d.courseCodes.length ? d.courseCodes[0] : null);
    if (d.session && !session) {
      setSession(d.session);
      got.push(`session ${d.session}`);
    }
    if (d.semester) {
      setSemester(String(d.semester));
      got.push(d.semester === 1 ? "first semester" : "second semester");
    }
    if (d.examType && d.examType !== "exam") {
      setExamType(d.examType);
      got.push(d.examType === "test" ? "test (CA)" : "Post-UTME");
    }
    setFilled(got);
  }

  function pickCourse(id: string) {
    setCourseId(id);
    const c = mine?.courses.find((x) => x.id === id);
    if (c) {
      setOptionCount(c.optionCount);
      setPenalty(String(c.negativeMark));
    }
  }

  useEffect(() => () => pages.forEach((p) => p.url && URL.revokeObjectURL(p.url)), [pages]);

  async function add(files: FileList | File[]) {
    const next: Page[] = [];
    for (const f of Array.from(files)) {
      next.push({ id: `${f.name}-${f.size}-${Math.random()}`, file: f, url: f.type.startsWith("image/") ? URL.createObjectURL(f) : null, hash: await sha(f), blur: await blurScore(f) });
    }
    const firstFile = pages.length === 0 ? next[0]?.file : undefined;
    setPages((p) => [...p, ...next]);
    if (firstFile) void detect(firstFile);
  }

  /** One line per file that needs fixing, shown on that file's row (K7). */
  const pageProblems = useMemo(() => {
    const out = new Map<number, { msg: string; fix: "replace" | "remove" }>();
    const seen = new Map<string, number>();
    pages.forEach((p, i) => {
      if (/heic|heif/i.test(p.file.type) || /\.hei[cf]$/i.test(p.file.name)) out.set(i, { msg: "iPhone HEIC photos do not open here. Save it as JPG first.", fix: "replace" });
      else if (aiOff && isImage(p.file)) out.set(i, { msg: "Photos need AI reading, which is off on this server. Upload the typed file instead.", fix: "replace" });
      else if (p.blur != null && p.blur < BLURRY) out.set(i, { msg: "Too blurry to read. Retake it flat, in daylight.", fix: "replace" });
      else if (seen.has(p.hash)) out.set(i, { msg: `Same as page ${seen.get(p.hash)! + 1}`, fix: "remove" });
      if (!seen.has(p.hash)) seen.set(p.hash, i);
    });
    return out;
  }, [pages, aiOff]);
  const general = useMemo(() => {
    const out: string[] = [];
    const size = pages.reduce((n, p) => n + p.file.size, 0) + (key?.size ?? 0);
    if (size > MAX) out.push("Uploads are limited to 40 MB in total.");
    if (aiOff && key && isImage(key)) out.push("The answer key is a photo. Add it as a typed file, or put the answers in the paper.");
    return out;
  }, [pages, key, aiOff]);
  const missing = [!courseId && "course", !session && "session", !(Number(timeLimit) > 0) && "time limit"].filter(Boolean) as string[];
  const ready = pages.length > 0 && !pageProblems.size && !general.length && !missing.length;
  const duplicate = err && /already uploaded/i.test(err);

  async function start() {
    setBusy(true);
    setErr(null);
    const fd = new FormData();
    pages.forEach((p) => fd.append("files", p.file));
    if (key) fd.append("answerKey", key);
    Object.entries({ courseId, session, semester, examType, timeLimitMin: timeLimit, optionCount: String(optionCount), negativeMark: penalty }).forEach(([k, v]) => fd.append(k, v));
    try {
      const r = await api<{ id: string }>("/admin/uploads", { method: "POST", body: fd });
      router.push(`/admin/uploads/view?id=${r.id}`);
    } catch (e) {
      setErr((e as ApiError).message);
      setBusy(false);
    }
  }

  function move(from: number, to: number) {
    setPages((p) => {
      const a = [...p];
      const [x] = a.splice(from, 1);
      a.splice(to, 0, x);
      return a;
    });
  }

  async function replaceAt(i: number, f: File) {
    const next: Page = { id: `${f.name}-${f.size}-${Math.random()}`, file: f, url: f.type.startsWith("image/") ? URL.createObjectURL(f) : null, hash: await sha(f), blur: await blurScore(f) };
    setPages((ps) => ps.map((p, j) => (j === i ? next : p)));
  }

  return (
    <>
      <Header back={{ href: "/admin/uploads", label: "Uploads" }} title="Upload a paper" />
      <Column>
        {config && (aiOff || config.storage === "local") && (
          <Banner
            tone="warn"
            icon="info"
            title="Testing mode"
            action={<button type="button" onClick={() => setNoteOpen((v) => !v)} aria-expanded={noteOpen} className="h-11 px-2 font-bold whitespace-nowrap underline underline-offset-2">{noteOpen ? "Hide" : "Details"}</button>}
          >
            {!noteOpen && (aiOff ? "Typed papers only, read on this computer." : "Files are saved on this computer.")}
            {noteOpen && (
              <>
                {aiOff && <>There is no ANTHROPIC_API_KEY, so typed papers (Word, text, PDF with selectable text) are read by the built-in parser: numbered questions, lettered options, and answers under each question or in an answer key. No explanations or topics are drafted, and photos can&apos;t be read. </>}
                {config.storage === "local" && <>Files are saved in .local-storage, not Supabase.</>}
              </>
            )}
          </Banner>
        )}
        <div className="grid gap-5 lg:grid-cols-[1fr_1fr] lg:gap-6">
          <div className="flex min-w-0 flex-col gap-4">
            <Panel title="Paper">
              {!pageProblems.size && (
                <DropZone
                  title="Drop files here or choose them"
                  sub={aiOff ? "PDF, Word or text. Up to 40 MB in total." : "PDF, Word, text or photos. Up to 40 MB in total."}
                  accept={ACCEPT}
                  onFiles={add}
                />
              )}
              {pages.length > 0 && (
                <ul className="flex flex-col">
                  {pages.map((p, i) => {
                    const bad = pageProblems.get(i);
                    return (
                      <li
                        key={p.id}
                        draggable
                        onDragStart={() => setDrag(i)}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={() => { if (drag != null && drag !== i) move(drag, i); setDrag(null); }}
                        className="flex items-center gap-3 border-b border-line py-3 last:border-b-0"
                      >
                        {bad ? (
                          <span className="flex-none text-bad-text"><Icon name="report" size={20} label="Problem" /></span>
                        ) : (
                          <span className="flex-none cursor-grab text-ink3" title="Drag to reorder"><Icon name="drag" size={20} /></span>
                        )}
                        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                          <strong className="truncate text-[15px]">{p.file.name}</strong>
                          <span className="text-[13px] text-ink2">{bad ? bad.msg : mb(p.file.size)}</span>
                        </div>
                        {bad ? (
                          <Button
                            kind="secondary"
                            size="md"
                            onClick={() => {
                              if (bad.fix === "remove") setPages((ps) => ps.filter((x) => x.id !== p.id));
                              else {
                                setSwapAt(i);
                                swap.current?.click();
                              }
                            }}
                          >
                            {bad.fix === "remove" ? "Remove" : "Replace"}
                          </Button>
                        ) : pageProblems.size ? (
                          <Tag tone="ok">Ready</Tag>
                        ) : (
                          <button type="button" onClick={() => setPages((ps) => ps.filter((x) => x.id !== p.id))} aria-label={`Remove ${p.file.name}`} className="flex h-11 w-11 flex-none items-center justify-center rounded-full text-ink2 hover:bg-raised">
                            <Icon name="close" size={18} />
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
              <input
                ref={swap}
                type="file"
                accept={ACCEPT}
                hidden
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f && swapAt != null) void replaceAt(swapAt, f);
                  e.target.value = "";
                }}
              />
            </Panel>
            <Panel title="Answer key, if you have it separately">
              {key ? (
                <div className="flex items-center gap-3">
                  <Icon name="file" size={20} />
                  <div className="flex min-w-0 flex-1 flex-col"><strong className="truncate text-[15px]">{key.name}</strong><span className="text-[13px] text-ink2">{mb(key.size)}</span></div>
                  <button type="button" onClick={() => setKey(null)} aria-label="Remove answer key" className="flex h-11 w-11 items-center justify-center rounded-full text-ink2 hover:bg-raised"><Icon name="close" size={18} /></button>
                </div>
              ) : (
                <Button kind="secondary" size="md" icon="plus" full onClick={() => keyInput.current?.click()}>Add a key</Button>
              )}
              <input ref={keyInput} type="file" accept={ACCEPT} hidden onChange={(e) => { setKey(e.target.files?.[0] ?? null); e.target.value = ""; }} />
            </Panel>
          </div>

          <div className="flex min-w-0 flex-col gap-4">
            {duplicate ? (
              <>
                <Banner tone="warn" icon="report" title="This paper is already uploaded">{err} Open that one, or change the session here.</Banner>
                <Link href="/admin/uploads" className="flex h-12 items-center justify-center rounded-[12px] border-[1.5px] border-line bg-surface text-[15px] font-bold hover:bg-raised">Open the existing paper</Link>
              </>
            ) : err ? (
              <Banner tone="bad" icon="report" title="Couldn't start this upload">{err}</Banner>
            ) : null}
            {filled.length > 0 && !duplicate && (
              <Banner tone="ok" icon="check" title="Filled in from the paper">
                {filled.join(", ").replace(/^./, (c) => c.toUpperCase())} came from the first page. Check they are right.
              </Banner>
            )}
            {notFound && !courseId && (
              <Banner tone="warn" icon="info">The paper says {notFound}, which isn&apos;t one of your courses. Pick the course, or ask a super admin to add it.</Banner>
            )}
            {general.map((g) => <Banner key={g} tone="bad" icon="report">{g}</Banner>)}
            <div className="grid grid-cols-2 gap-x-3 gap-y-4">
              <Field label="Course" error={pages.length && !courseId ? "Choose the course" : null}>
                <Select id="f-course" value={courseId} onChange={(e) => pickCourse(e.target.value)}>
                  <option value="">Choose</option>
                  {mine?.courses.map((c) => <option key={c.id} value={c.id}>{c.code}</option>)}
                </Select>
              </Field>
              <Field label="Session" error={pages.length && !session ? "Choose the session" : null}>
                <Select id="f-session" value={session} onChange={(e) => setSession(e.target.value)}>
                  <option value="">Choose</option>
                  {sessions(session).map((s) => <option key={s}>{s}</option>)}
                </Select>
              </Field>
              <Field label="Semester">
                <Select value={semester} onChange={(e) => setSemester(e.target.value)}><option value="1">First</option><option value="2">Second</option></Select>
              </Field>
              <Field label="Exam type">
                <Select value={examType} onChange={(e) => setExamType(e.target.value)}><option value="exam">Exam</option><option value="test">Test (CA)</option><option value="post_utme">Post-UTME</option></Select>
              </Field>
              <Field label="Time limit, minutes">
                <input id="f-time" type="number" inputMode="numeric" min={1} max={300} value={timeLimit} onChange={(e) => setTimeLimit(e.target.value)} className={inputCls} />
              </Field>
              <Field label="Options">
                <Select value={optionCount} onChange={(e) => setOptionCount(Number(e.target.value))}><option value={4}>A to D</option><option value={5}>A to E</option></Select>
              </Field>
              <Field label="Wrong answer" hint="Students see this before they start." className="col-span-2">
                <Select value={penalty} onChange={(e) => setPenalty(e.target.value)}>
                  <option value="0">No penalty</option><option value="0.25">Lose 0.25</option><option value="0.33">Lose 0.33</option><option value="0.5">Lose 0.5</option><option value="1">Lose 1</option>
                </Select>
              </Field>
            </div>
            {pages.length > 0 && missing.length > 0 && <span className="text-[14px] text-ink2">Choose the {missing.join(" and ")} to carry on.</span>}
            <Button size="md" className="h-12 self-start" disabled={!ready} loading={busy} working="Sending" onClick={start}>Read this paper</Button>
          </div>
        </div>
      </Column>
    </>
  );
}
