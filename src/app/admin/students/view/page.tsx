"use client";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { api } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { Cell, ErrorLine, Field, Header, LoadError, Page, Panel, Row, Select, Stat, Stats, Status, Table, dayMonth, errText, naira } from "@/components/admin/kit";
import { ScoreLine, TopicBars, clock, streakDays, type Scorecard } from "@/components/admin/people-bits";
import { Dialog, Skeleton, useToast } from "@/components/ui/kit";
import { Button } from "@/components/ui/button";
import { Gate } from "@/components/gate";

type Detail = {
  profile: { id: string; name: string | null; email: string | null; phone: string | null; path: string | null; institution: { id: string; name: string; shortCode: string } | null; stage: string | null; level: number | null; joinedAt: string; suspended: boolean };
  partner: { id: string; kind: "centre" | "ambassador"; name: string; code: string; source: string | null; at: string | null } | null;
  shareScores: boolean | null;
  premiumHistory: { kind: "payment" | "grant" | "discount"; label: string; at: string; amountNaira: number }[];
  scorecard: Scorecard;
};

export default function StudentPage() {
  return (
    <Gate need="super">
      <Suspense>
        <StudentView />
      </Suspense>
    </Gate>
  );
}

/** K30: one student's scorecard, with their partner and payments. Admins see every student's. */
function StudentView() {
  const id = useSearchParams().get("id") ?? "";
  const { data, error, reload } = useApi<Detail>(id ? `/admin/students/${id}` : null);
  const [moving, setMoving] = useState(false);
  const back = { href: "/admin/students", label: "Students" };

  if (!data) {
    return (
      <>
        <Header back={back} title={error ? "Student" : <Skeleton className="h-9 w-64" />} />
        <Page>
          {error ? (
            <LoadError onRetry={reload} title={error.status === 404 ? "We couldn't find this student" : undefined}>
              {error.status === 404 ? "They may have deleted their account." : undefined}
            </LoadError>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[104px] rounded-[20px]" />)}</div>
              <div className="grid gap-5 lg:grid-cols-[1.35fr_1fr]"><Skeleton className="h-[240px] rounded-[20px]" /><Skeleton className="h-[240px] rounded-[20px]" /></div>
            </>
          )}
        </Page>
      </>
    );
  }

  const { profile, partner, scorecard: sc } = data;
  const name = profile.name ?? "No name yet";
  const what = sc.subtitle ?? sc.student.stage ?? profile.institution?.name ?? null;
  const joined = partner ? (partner.kind === "centre" ? `Joined through ${partner.name}.` : `Invited by ${partner.name}.`) : null;
  const sub = [what ? `${what}.` : null, joined, profile.suspended ? "Suspended." : null].filter(Boolean).join(" ");
  const streak = streakDays(sc.streak);
  const payments = data.premiumHistory.filter((h) => h.kind !== "discount");
  const discountFor = (at: string) => data.premiumHistory.find((h) => h.kind === "discount" && h.at === at);

  return (
    <>
      <Header back={back} title={name} sub={sub || profile.email || profile.phone}>
        <Button kind="secondary" size="md" className="h-12" onClick={() => setMoving(true)}>{partner ? "Move to another partner" : "Add a partner"}</Button>
        <Button kind="secondary" size="md" className="h-12 print:hidden" onClick={() => window.print()}>Export PDF</Button>
      </Header>
      <Page>
        <Stats>
          <Stat label="Average" value={sc.average == null ? "–" : `${sc.average}%`} />
          <Stat label="Tests" value={sc.tests} />
          <Stat label="Per question" value={sc.secondsPerQuestion == null ? "–" : `${Math.round(sc.secondsPerQuestion)} s`} />
          <Stat label="Day streak" value={streak ?? "–"} />
        </Stats>

        <div className="grid items-start gap-5 lg:grid-cols-[1.35fr_1fr]">
          <div className="flex min-w-0 flex-col gap-5">
            <Panel title="Last 10 tests">
              <ScoreLine points={sc.last10} />
            </Panel>
            <Panel title="Every test">
              {sc.attempts.length ? (
                <Table cols={[{ label: "Test" }, { label: "Score", align: "right" }, { label: "Time", align: "right" }]} minWidth={400}>
                  {sc.attempts.map((a) => (
                    <Row key={a.id}>
                      <Cell strong>{a.title}</Cell>
                      <Cell align="right">{a.score} of {a.total}</Cell>
                      <Cell align="right">{clock(a.seconds)}</Cell>
                    </Row>
                  ))}
                </Table>
              ) : (
                <p className="text-[15px] text-ink2">{name.split(" ")[0]} hasn&apos;t finished a test yet.</p>
              )}
            </Panel>
          </div>
          <div className="flex min-w-0 flex-col gap-5">
            <Panel title="Topics to work on">
              <TopicBars topics={sc.topics.slice(0, 3)} />
            </Panel>
            <Panel title="Payments">
              {payments.length ? (
                <ul className="flex flex-col">
                  {payments.map((p, i) => {
                    const d = p.kind === "payment" ? discountFor(p.at) : undefined;
                    return (
                      <li key={i} className="flex items-center gap-3 border-b border-line py-3 last:border-b-0">
                        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                          <strong className="text-[15px]">{p.kind === "grant" ? `Given by hand, ${p.label}` : `${naira(p.amountNaira)}, ${p.label}`}</strong>
                          <span className="text-[13px] text-ink2">{d ? `${d.label}, ${naira(d.amountNaira)} off` : dayMonth(p.at)}</span>
                        </div>
                        <Status s={p.kind === "grant" ? "approved" : "paid"}>{p.kind === "grant" ? "Given" : "Paid"}</Status>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="text-[15px] text-ink2">No payments yet.</p>
              )}
              {partner && payments.some((p) => p.kind === "payment") && (
                <p className="text-[13px] text-ink2">{partner.name} gets their commission on each payment, split by Paystack.</p>
              )}
            </Panel>
          </div>
        </div>
      </Page>

      <MovePartner open={moving} onClose={() => setMoving(false)} studentId={profile.id} current={partner?.id ?? null} onMoved={reload} />
    </>
  );
}

function MovePartner({ open, onClose, studentId, current, onMoved }: { open: boolean; onClose: () => void; studentId: string; current: string | null; onMoved: () => void }) {
  const { data } = useApi<{ rows: { id: string; name: string; kind: string; status: string }[] }>(open ? "/admin/partners" : null);
  const [pick, setPick] = useState<string>(current ?? "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const toast = useToast();

  async function save() {
    setBusy(true);
    setErr(null);
    try {
      const r = await api<{ paidBefore?: boolean }>(`/admin/students/${studentId}/partner`, { method: "POST", body: { partnerId: pick || null } });
      toast.show("Partner changed", r.paidBefore ? "Commissions already paid stay where they are. Only future payments follow." : undefined);
      onClose();
      onMoved();
    } catch (e) {
      setErr(errText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {toast.node}
      <Dialog open={open} onClose={onClose} label="Move to another partner">
        <h2 className="font-display text-[26px] leading-tight font-extrabold">Move to another partner</h2>
        <Field label="Partner" hint="Only future payments follow the change.">
          <Select value={pick} onChange={(e) => setPick(e.target.value)}>
            <option value="">No partner</option>
            {data?.rows.map((p) => <option key={p.id} value={p.id}>{p.name}{p.kind === "ambassador" ? ", ambassador" : ""}</option>)}
          </Select>
        </Field>
        {err && <ErrorLine>{err}</ErrorLine>}
        <div className="flex gap-2">
          <Button size="md" className="h-12" loading={busy} working="Saving" disabled={pick === (current ?? "")} onClick={save}>Move</Button>
          <Button kind="quiet" size="md" className="h-12" onClick={onClose}>Cancel</Button>
        </div>
      </Dialog>
    </>
  );
}
