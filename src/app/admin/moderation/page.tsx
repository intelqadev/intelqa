"use client";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { api } from "@/lib/api";
import { Gate } from "@/components/gate";
import { Cell, ErrorLine, Header, Hero, LoadError, Page, Row, Table, TableSkeleton, dayMonth, errText, when } from "@/components/admin/kit";
import { ModTabs, perQ, testName, useModeration, type ModTab } from "@/components/admin/mod-bits";
import { Button } from "@/components/ui/button";

export default function ModerationPage() {
  return (
    <Gate need="super">
      <Suspense>
        <Moderation />
      </Suspense>
    </Gate>
  );
}

/** K23 held tests, K25 name changes, K26 hidden students. */
function Moderation() {
  const raw = useSearchParams().get("tab");
  const tab: ModTab = raw === "names" || raw === "hidden" ? raw : "held";
  const { sessions, names, hidden } = useModeration();
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function act(key: string, path: string, body: unknown, after: () => void) {
    setBusy(key);
    setErr(null);
    try {
      await api(path, { method: "POST", body });
      after();
    } catch (e) {
      setErr(errText(e));
    } finally {
      setBusy(null);
    }
  }

  const counts = { held: sessions.data?.sessions.length, names: names.data?.names.length, hidden: hidden.data?.students.length };
  const cur = tab === "held" ? sessions : tab === "names" ? names : hidden;

  return (
    <>
      <Header title="Moderation" />
      <Page>
        <ModTabs tab={tab} counts={counts} />
        {err && <ErrorLine>{err}</ErrorLine>}
        {cur.error && !cur.data ? (
          <LoadError onRetry={cur.reload} />
        ) : !cur.data ? (
          <TableSkeleton rows={3} />
        ) : tab === "held" ? (
          <>
            <p className="text-[15px] text-ink2">Held when at least 5 answers took under 3 seconds each and 90% or more were right.</p>
            {!sessions.data!.sessions.length ? (
              <Hero glyph="check" title="No held tests">Very fast, very accurate tests wait here before they reach a board.</Hero>
            ) : (
              <Table cols={[{ label: "Student" }, { label: "Test" }, { label: "Score", align: "right" }, { label: "Per question", align: "right" }, { label: "When" }]}>
                {sessions.data!.sessions.map((h) => (
                  <Row key={h.id} href={`/admin/moderation/held?id=${h.id}`} label={`${h.student.name}, ${testName(h)}`}>
                    <Cell strong>{h.student.name}</Cell>
                    <Cell>{testName(h)}</Cell>
                    <Cell align="right">{h.score} of {h.maxScore}</Cell>
                    <Cell align="right">{perQ(h).toFixed(1)} s</Cell>
                    <Cell>{when(h.submittedAt)}</Cell>
                  </Row>
                ))}
              </Table>
            )}
          </>
        ) : tab === "names" ? (
          !names.data!.names.length ? (
            <Hero glyph="check" title="No name changes waiting">New names that pass the word filter are approved on their own.</Hero>
          ) : (
            <Table cols={[{ label: "Now" }, { label: "Wants" }, { label: "Asked" }, { label: <span className="sr-only">Decide</span> }]}>
              {names.data!.names.map((n) => (
                <Row key={n.id}>
                  <Cell strong>{n.current}</Cell>
                  <Cell>{n.requested}</Cell>
                  <Cell>{n.at ? when(n.at, false) : "–"}</Cell>
                  <Cell align="right">
                    <span className="inline-flex gap-2">
                      <Button kind="secondary" size="md" loading={busy === `r${n.id}`} onClick={() => act(`r${n.id}`, `/admin/moderation/names/${n.id}`, { action: "reject" }, names.reload)}>Refuse</Button>
                      <Button size="md" loading={busy === `a${n.id}`} onClick={() => act(`a${n.id}`, `/admin/moderation/names/${n.id}`, { action: "approve" }, names.reload)}>Approve</Button>
                    </span>
                  </Cell>
                </Row>
              ))}
            </Table>
          )
        ) : !hidden.data!.students.length ? (
          <Hero glyph="check" title="Nobody is hidden">Students you hide from boards or suspend show here, so you can bring them back.</Hero>
        ) : (
          <Table cols={[{ label: "Student" }, { label: "Why" }, { label: "Since" }, { label: <span className="sr-only">Undo</span> }]}>
            {hidden.data!.students.map((s) => (
              <Row key={s.id}>
                <Cell strong>{s.name}</Cell>
                <Cell>{s.reason ?? (s.suspended ? "Suspended" : "Hidden from boards")}</Cell>
                <Cell>{s.since ? dayMonth(s.since) : "–"}</Cell>
                <Cell align="right">
                  {s.suspended ? (
                    <Button kind="secondary" size="md" loading={busy === s.id} onClick={() => act(s.id, `/admin/students/${s.id}/unsuspend`, undefined, hidden.reload)}>Lift suspension</Button>
                  ) : (
                    <Button kind="secondary" size="md" loading={busy === s.id} onClick={() => act(s.id, `/admin/students/${s.id}/visibility`, { hidden: false }, hidden.reload)}>Show on boards</Button>
                  )}
                </Cell>
              </Row>
            ))}
          </Table>
        )}
      </Page>
    </>
  );
}
