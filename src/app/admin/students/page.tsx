"use client";
import { useEffect, useMemo, useState } from "react";
import { useApi } from "@/lib/use-api";
import { Cell, Filters, Header, Hero, LoadError, Page, Row, Select, Status, Table, TableSkeleton, inputCls, when } from "@/components/admin/kit";
import { Button } from "@/components/ui/button";
import { Gate } from "@/components/gate";
import { Icon } from "@/components/ui/icon";
import { studying } from "@/components/admin/people-bits";

type Student = {
  id: string;
  name: string;
  email: string | null;
  path: "university" | "jamb" | "professional" | null;
  institution: string | null;
  stage: string | null;
  level: number | null;
  partner: string | null;
  premium: boolean;
  average: number | null;
  lastActive: string | null;
};
type List = { rows: Student[]; total: number; page?: number; pageSize?: number };
type Catalogue = { institutions: { id: string; name: string; shortCode: string; kind?: string }[] };
type Partners = { rows: { id: string; name: string }[] };

const PATHS = { university: "University", jamb: "JAMB", professional: "Professional exams" } as const;

/** K29: every student, searchable, with filters for path, school or body, partner and plan. */
export default function StudentsPage() {
  return (
    <Gate need="super">
      <Students />
    </Gate>
  );
}

function Students() {
  const [typed, setTyped] = useState("");
  const [q, setQ] = useState("");
  const [path, setPath] = useState("");
  const [inst, setInst] = useState("");
  const [partner, setPartner] = useState("");
  const [plan, setPlan] = useState<"all" | "premium" | "free" | "quiet">("all");
  const [page, setPage] = useState(1);

  // Search after a short pause, not on every key.
  useEffect(() => {
    const t = setTimeout(() => setQ(typed.trim()), 300);
    return () => clearTimeout(t);
  }, [typed]);

  const query = useMemo(() => {
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (path) p.set("path", path);
    if (inst) p.set("institution", inst);
    if (partner) p.set("partner", partner);
    if (plan === "premium") p.set("premium", "yes");
    if (plan === "free") p.set("premium", "no");
    if (plan === "quiet") p.set("active", "no");
    if (page > 1) p.set("page", String(page));
    return p.toString();
  }, [q, path, inst, partner, plan, page]);

  const { data, error, loading, reload } = useApi<List>(`/admin/students${query ? `?${query}` : ""}`);
  const { data: cat } = useApi<Catalogue>("/admin/catalogue");
  const { data: partners } = useApi<Partners>("/admin/partners");
  const reset = (fn: () => void) => {
    fn();
    setPage(1);
  };

  function exportCsv() {
    if (!data) return;
    const head = ["Student", "Email or phone", "Path", "Studying", "Partner", "Average", "Last active", "Plan"];
    const lines = data.rows.map((s) => [s.name, s.email ?? "", s.path ? PATHS[s.path] : "", studying(s), s.partner ?? "None", s.average == null ? "" : `${s.average}%`, s.lastActive ? new Date(s.lastActive).toISOString().slice(0, 10) : "", s.premium ? "Premium" : "Free"]);
    const csv = [head, ...lines].map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = "intelqa-students.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  }

  const filtered = !!(q || path || inst || partner || plan !== "all");
  const pageSize = data?.pageSize ?? 50;

  return (
    <>
      <Header title="Students">
        <Button kind="secondary" size="md" className="h-12" icon="download" disabled={!data?.rows.length} onClick={exportCsv}>Export</Button>
      </Header>
      <Page>
        <div className="flex flex-col gap-3 lg:flex-row lg:flex-wrap">
          <label className="relative flex items-center lg:w-[300px]">
            <span className="sr-only">Search students</span>
            <span className="pointer-events-none absolute left-4 text-ink2"><Icon name="search" size={18} /></span>
            <input value={typed} onChange={(e) => { setTyped(e.target.value); setPage(1); }} placeholder="Name, phone or email" className={`${inputCls} h-12 pl-11`} type="search" />
          </label>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:flex">
            <Select aria-label="Path" value={path} onChange={(e) => reset(() => setPath(e.target.value))} className="[&>select]:h-12 [&>select]:font-bold lg:w-[150px]">
              <option value="">All paths</option>
              {Object.entries(PATHS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </Select>
            <Select aria-label="School or exam body" value={inst} onChange={(e) => reset(() => setInst(e.target.value))} className="[&>select]:h-12 [&>select]:font-bold lg:w-[230px]">
              <option value="">All schools and bodies</option>
              {cat?.institutions.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
            </Select>
            <Select aria-label="Partner" value={partner} onChange={(e) => reset(() => setPartner(e.target.value))} className="[&>select]:h-12 [&>select]:font-bold lg:w-[180px]">
              <option value="">All partners</option>
              <option value="none">No partner</option>
              {partners?.rows.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </Select>
          </div>
        </div>
        <Filters
          value={plan}
          onChange={(v) => reset(() => setPlan(v))}
          options={[
            { value: "all", label: "Everyone" },
            { value: "premium", label: "Premium" },
            { value: "free", label: "Free" },
            { value: "quiet", label: "Quiet for 7 days" },
          ]}
        />

        {error && !data ? (
          <LoadError onRetry={reload} title="Students did not load">Check your connection and try again.</LoadError>
        ) : !data ? (
          <TableSkeleton />
        ) : !data.rows.length ? (
          filtered ? (
            <Hero
              glyph="zoom"
              title={q ? `No student matches "${q}"` : "No student matches these filters"}
              action={<Button size="md" className="h-12" onClick={() => { setTyped(""); setQ(""); setPath(""); setInst(""); setPartner(""); setPlan("all"); setPage(1); }}>{q ? "Clear search" : "Clear filters"}</Button>}
            >
              {q ? "Check the spelling, or search by phone number or email instead." : "Try fewer filters."}
            </Hero>
          ) : (
            <Hero glyph="profile" title="No students yet">Students show up here once they sign up and finish setup.</Hero>
          )
        ) : (
          <>
            <Table cols={[{ label: "Student" }, { label: "Studying" }, { label: "Partner" }, { label: "Average", align: "right" }, { label: "Last active" }, { label: "Plan" }]} minWidth={820}>
              {data.rows.map((s) => (
                <Row key={s.id} href={`/admin/students/view?id=${s.id}`} label={`Open ${s.name}`}>
                  <Cell strong>{s.name}</Cell>
                  <Cell>{studying(s)}</Cell>
                  <Cell>{s.partner ?? "None"}</Cell>
                  <Cell align="right">{s.average == null ? "–" : `${s.average}%`}</Cell>
                  <Cell>{when(s.lastActive, false)}</Cell>
                  <Cell><Status s={s.premium ? "premium" : "free"} /></Cell>
                </Row>
              ))}
            </Table>
            <div className="flex flex-wrap items-center justify-between gap-3 text-[14px] text-ink2">
              <span>
                {data.total.toLocaleString()} student{data.total === 1 ? "" : "s"}
                {data.total > data.rows.length && `, showing ${(page - 1) * pageSize + 1}–${(page - 1) * pageSize + data.rows.length}`}
              </span>
              {data.total > pageSize && (
                <div className="flex gap-2">
                  <Button kind="secondary" size="sm" disabled={page === 1 || loading} onClick={() => setPage((p) => p - 1)}>Previous</Button>
                  <Button kind="secondary" size="sm" disabled={page * pageSize >= data.total || loading} onClick={() => setPage((p) => p + 1)}>Next</Button>
                </div>
              )}
            </div>
          </>
        )}
      </Page>
    </>
  );
}
