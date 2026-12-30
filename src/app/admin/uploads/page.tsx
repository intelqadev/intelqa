"use client";
import { paperLabel, type PaperKind } from "@/lib/paper-label";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { useApi } from "@/lib/use-api";
import { Action, Cell, Filters, Header, Hero, LoadError, Page, Row, Status, Table, TableSkeleton, when } from "@/components/admin/kit";

type Upload = {
  id: string;
  courseCode: string;
  session: string;
  semester: number;
  examType: string;
  courseTitle?: string;
  kind?: PaperKind;
  body?: string;
  status: string;
  progress: { step: number; total: number; label: string } | null;
  error: string | null;
  pages: number;
  source: string | null;
  uploadedBy: string;
  createdAt: string;
  paperId: string | null;
  /** Newer servers send how many questions were read. */
  questions?: number | null;
};

type F = "" | "processing" | "in_review" | "published" | "failed";

const SOURCE = (mime: string | null, n: number) =>
  !mime ? "–" : mime === "application/pdf" ? `PDF${n > 1 ? `, ${n} files` : ""}` : mime.includes("word") ? "Word file" : mime.startsWith("image/") ? `${n} photo${n === 1 ? "" : "s"}` : "Text file";

export default function UploadsPage() {
  return (
    <Suspense>
      <Uploads />
    </Suspense>
  );
}

/** K5: every upload with where it is in the pipeline. */
function Uploads() {
  const initial = (useSearchParams().get("status") ?? "") as F;
  const [status, setStatus] = useState<F>(initial);
  const { data, error, reload } = useApi<{ uploads: Upload[]; counts: Record<string, number> }>("/admin/uploads");
  const all = data?.uploads ?? [];
  const list = all.filter((u) => !status || u.status === status);

  return (
    <>
      <Header title="Uploads">
        <Action href="/admin/uploads/new" icon="plus">Upload a paper</Action>
      </Header>
      <Page>
        {error && !data ? (
          <LoadError onRetry={reload} />
        ) : !data ? (
          <TableSkeleton />
        ) : !all.length ? (
          <Hero tone="sky" glyph="download" title="Upload your first past paper" action={<Action href="/admin/uploads/new">Upload a paper</Action>}>
            Photos from your phone work. So do scanned PDFs and Word files.
          </Hero>
        ) : (
          <>
            <Filters<F>
              value={status}
              onChange={setStatus}
              options={[
                { value: "", label: "All" },
                { value: "processing", label: "Reading" },
                { value: "in_review", label: "To review" },
                { value: "published", label: "Published" },
                { value: "failed", label: "Failed" },
              ]}
            />
            {list.length ? (
              <Table
                cols={[{ label: "Paper" }, { label: "Source" }, { label: "Questions", align: "right" }, { label: "Uploaded" }, { label: "Status" }]}
              >
                {list.map((u) => (
                  <Row
                    key={u.id}
                    href={u.status === "in_review" && u.paperId ? `/admin/review?paper=${u.paperId}` : `/admin/uploads/view?id=${u.id}`}
                    label={paperLabel({ ...u, code: u.courseCode, title: u.courseTitle })}
                  >
                    <Cell strong>{paperLabel({ ...u, code: u.courseCode, title: u.courseTitle })}</Cell>
                    <Cell>{SOURCE(u.source, u.pages)}</Cell>
                    <Cell align="right">{u.questions ?? "–"}</Cell>
                    <Cell>{when(u.createdAt)}</Cell>
                    <Cell><Status s={u.status} /></Cell>
                  </Row>
                ))}
              </Table>
            ) : (
              <p className="py-6 text-[15px] text-ink2">No uploads here.</p>
            )}
          </>
        )}
      </Page>
    </>
  );
}
