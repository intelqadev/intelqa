"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useRef, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { Cell, ErrorLine, Field, Header, Page, Panel, Row, Select, Stat, Stats, Table, useMyCourses } from "@/components/admin/kit";
import { DropZone } from "@/components/admin/uploads-bits";
import { Tag } from "@/components/ui/kit";
import { Button } from "@/components/ui/button";

type Preview = { rows: number; mapping: { column: string; field: string | null }[]; ready: number; errors: { row: number; message: string; question?: string }[] };

export default function ImportPage() {
  return (
    <Suspense>
      <Import />
    </Suspense>
  );
}

const back = { href: "/admin/bank", label: "Question bank" };

/** K15: columns matched automatically; skipped rows listed with why, before anything is imported. */
function Import() {
  const router = useRouter();
  const { data: mine } = useMyCourses();
  const [picked, setCourseId] = useState(useSearchParams().get("course") ?? "");
  const courseId = picked || mine?.courses[0]?.id || "";
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [busy, setBusy] = useState<"check" | "import" | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const again = useRef<HTMLInputElement>(null);
  const code = mine?.courses.find((c) => c.id === courseId)?.code ?? "";

  async function send(commit: boolean, f = file) {
    if (!f || !courseId) return;
    setBusy(commit ? "import" : "check");
    setErr(null);
    const fd = new FormData();
    fd.append("file", f);
    fd.append("courseId", courseId);
    fd.append("commit", String(commit));
    try {
      const r = await api<Preview & { imported?: number }>("/admin/questions/import", { method: "POST", body: fd });
      if (commit) router.push(`/admin/bank?course=${courseId}`);
      else setPreview(r);
    } catch (e) {
      setErr((e as ApiError).message);
    } finally {
      setBusy(null);
    }
  }

  const choose = (f: File) => {
    setFile(f);
    setPreview(null);
    void send(false, f);
  };

  return (
    <>
      <Header back={back} title="Import questions">
        {preview && (
          <>
            <Button kind="secondary" size="md" className="h-12" onClick={() => again.current?.click()}>Choose another file</Button>
            <Button size="md" className="h-12" disabled={!preview.ready} loading={busy === "import"} working="Importing" onClick={() => send(true)}>Import {preview.ready} to review</Button>
          </>
        )}
      </Header>
      <input ref={again} type="file" accept=".csv,text/csv" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) choose(f); e.target.value = ""; }} />
      <Page>
        {err && <ErrorLine onRetry={file ? () => send(false) : undefined}>{err}</ErrorLine>}
        {!preview ? (
          <div className="flex max-w-[640px] flex-col gap-4">
            <p className="text-[15px] leading-relaxed text-ink2">For questions that are already typed. Use a header row; columns like question, a, b, c, d, answer, topic and explanation are matched for you.</p>
            <Field label="Course">
              <Select value={courseId} onChange={(e) => setCourseId(e.target.value)}>
                {mine?.courses.map((c) => <option key={c.id} value={c.id}>{c.code}</option>)}
              </Select>
            </Field>
            <DropZone
              title={busy === "check" ? "Checking the file" : file ? file.name : "Drop a CSV here or choose it"}
              sub="One question per row."
              accept=".csv,text/csv"
              multiple={false}
              disabled={!courseId || busy === "check"}
              onFiles={(fs) => choose(fs[0])}
            />
          </div>
        ) : (
          <>
            <Stats cols={3}>
              <Stat label="Ready" value={preview.ready} />
              <Stat label="Skipped" value={preview.errors.length} note={preview.errors.length ? "See why below" : undefined} tone="bad" />
              <Stat label="Course" value={code} />
            </Stats>
            <Panel title="Columns we matched">
              <div className="flex flex-wrap gap-2">
                {preview.mapping.map((m) => (
                  <Tag key={m.column} tone={m.field ? "sky" : "grey"}>{m.column}{m.field ? "" : ", ignored"}</Tag>
                ))}
              </div>
            </Panel>
            {preview.errors.length > 0 && (
              <Table cols={[{ label: "Row" }, { label: "Question" }, { label: "Why we skipped it" }]} minWidth={600}>
                {preview.errors.slice(0, 100).map((e) => (
                  <Row key={e.row}>
                    <Cell strong className="w-20">{e.row}</Cell>
                    <Cell>{e.question ?? "–"}</Cell>
                    <Cell>{e.message}</Cell>
                  </Row>
                ))}
              </Table>
            )}
            <p className="text-[14px] text-ink2">Imported questions still need a key, an explanation and approval.</p>
          </>
        )}
      </Page>
    </>
  );
}
