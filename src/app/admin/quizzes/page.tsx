"use client";
import { useState } from "react";
import { useApi } from "@/lib/use-api";
import { Action, Cell, Filters, Header, Hero, LoadError, Page, Row, Status, Table, TableSkeleton, dayMonth } from "@/components/admin/kit";

export type AdminQuizRow = {
  id: string;
  title: string;
  courseId: string;
  courseCode: string;
  status: "draft" | "live" | "closed";
  questions: number;
  timeLimitMin: number;
  topics: number;
  closesAt: string | null;
  publishedAt: string | null;
  createdAt: string;
  sittings: number;
  students: number;
  average: number | null;
};

type F = "" | "live" | "draft" | "closed";

/** K16: every quiz in the admin's courses. */
export default function QuizzesPage() {
  const [status, setStatus] = useState<F>("");
  const { data, error, reload } = useApi<{ quizzes: AdminQuizRow[]; counts: Record<string, number> }>("/admin/quizzes");
  const all = data?.quizzes ?? [];
  const list = all.filter((q) => !status || q.status === status);

  return (
    <>
      <Header title="Quizzes">
        <Action href="/admin/quizzes/new" icon="plus">New quiz</Action>
      </Header>
      <Page>
        {error && !data ? (
          <LoadError onRetry={reload} />
        ) : !data ? (
          <TableSkeleton />
        ) : !all.length ? (
          <Hero tone="sky" glyph="zap" title="Make your first quiz" action={<Action href="/admin/quizzes/new">New quiz</Action>}>
            Pick a course, the topics and how many questions. Students find it on their Practise tab.
          </Hero>
        ) : (
          <>
            <Filters<F>
              value={status}
              onChange={setStatus}
              options={[
                { value: "", label: "All" },
                { value: "live", label: "Live" },
                { value: "draft", label: "Draft" },
                { value: "closed", label: "Closed" },
              ]}
            />
            {list.length ? (
              <Table
                cols={[{ label: "Quiz" }, { label: "Course" }, { label: "Questions", align: "right" }, { label: "Students", align: "right" }, { label: "Average", align: "right" }, { label: "Created" }, { label: "Status" }]}
                minWidth={820}
              >
                {list.map((q) => (
                  <Row key={q.id} href={`/admin/quizzes/view?id=${q.id}`}>
                    <Cell strong>{q.title}</Cell>
                    <Cell>{q.courseCode}</Cell>
                    <Cell align="right">{q.questions}</Cell>
                    <Cell align="right">{q.sittings ? q.students.toLocaleString() : "–"}</Cell>
                    <Cell align="right">{q.sittings && q.average != null ? `${q.average}%` : "–"}</Cell>
                    <Cell>{dayMonth(q.createdAt)}</Cell>
                    <Cell><Status s={q.status} /></Cell>
                  </Row>
                ))}
              </Table>
            ) : (
              <p className="py-6 text-[15px] text-ink2">No quizzes here.</p>
            )}
          </>
        )}
      </Page>
    </>
  );
}
