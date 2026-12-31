"use client";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { api } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { Cell, ErrorLine, Field, Header, LoadError, Page, Panel, Row, Stat, Stats, Status, Table, dayMonth, errText, inputCls, naira } from "@/components/admin/kit";
import { SetupLinkDialog } from "@/components/admin/partner-bits";
import { Gate } from "@/components/gate";
import { Avatar, Banner, Dialog, Skeleton, useToast } from "@/components/ui/kit";
import { Button } from "@/components/ui/button";

type Detail = {
  partner: {
    id: string;
    kind: "centre" | "ambassador";
    name: string;
    area: string | null;
    code: string;
    status: "invited" | "setting_up" | "live" | "paused";
    commissionNaira: number;
    contactName?: string | null;
    contactEmail?: string | null;
    pausedReason?: string | null;
    institution?: string | null;
  };
  cycles: { label: string; students: number; paying: number; earnedNaira: number }[];
  commissions: { id: string; student?: string; firstName?: string; at: string; paidNaira: number; commissionNaira: number; status: "paid" | "reversed" }[];
  students: unknown[];
  staff: { id: string; name: string; role: "owner" | "tutor"; stages?: string[] | null }[];
  bank: { bankName: string; last4: string; accountName: string } | null;
  pendingBankChange: { id: string; bankName: string; accountName: string; last4?: string } | null;
  allTimeNaira?: number;
};

export default function PartnerPage() {
  return (
    <Gate need="super">
      <Suspense>
        <PartnerView />
      </Suspense>
    </Gate>
  );
}

/** K34: one partner. Bank changes wait here for approval; commission, pause and setup links live here too. */
function PartnerView() {
  const id = useSearchParams().get("id") ?? "";
  const { data, error, reload } = useApi<Detail>(id ? `/admin/partners/${id}` : null);
  const [dialog, setDialog] = useState<"commission" | "pause" | "reverse" | null>(null);
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [reversing, setReversing] = useState<Detail["commissions"][number] | null>(null);
  const [link, setLink] = useState<string | null>(null);
  const [emailed, setEmailed] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const toast = useToast();
  const back = { href: "/admin/partners", label: "Partners" };

  if (!data) {
    return (
      <>
        <Header back={back} title={error ? "Partner" : <Skeleton className="h-9 w-64" />} />
        <Page>
          {error ? (
            <LoadError onRetry={reload} />
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[104px] rounded-[20px]" />)}</div>
              <Skeleton className="h-[260px] rounded-[20px]" />
            </>
          )}
        </Page>
      </>
    );
  }

  const { partner: p, cycles, commissions, staff, pendingBankChange: change } = data;
  const cycle = cycles[0];
  const allTime = data.allTimeNaira ?? cycles.reduce((s, c) => s + c.earnedNaira, 0);
  const kindLine = p.kind === "centre" ? "Tutorial centre" : "Ambassador";
  const sub = `${kindLine}${p.area ? ` in ${p.area}` : p.institution ? ` at ${p.institution}` : ""}. Code ${p.code}.${p.status === "paused" ? " Paused." : ""}`;
  const cycleName = /diet/i.test(cycle?.label ?? "") ? "diet" : /semester/i.test(cycle?.label ?? "") ? "semester" : /utme|year/i.test(cycle?.label ?? "") ? "year" : "cycle";

  async function run(key: string, fn: () => Promise<void>, done?: string) {
    setBusy(key);
    setErr(null);
    try {
      await fn();
      if (done) toast.show(done);
      setDialog(null);
      reload();
    } catch (e) {
      setErr(errText(e));
    } finally {
      setBusy(null);
    }
  }

  const newLink = () =>
    run("link", async () => {
      const r = await api<{ setupLink: string; emailed?: boolean }>(`/admin/partners/${p.id}/setup-link`, { method: "POST" });
      setLink(r.setupLink);
      setEmailed(!!r.emailed);
    });

  return (
    <>
      {toast.node}
      <Header back={back} title={p.name} sub={sub}>
        {p.status === "invited" && <Button kind="secondary" size="md" className="h-12" loading={busy === "link"} onClick={newLink}>New setup link</Button>}
        <Button kind="secondary" size="md" className="h-12" onClick={() => { setAmount(String(p.commissionNaira)); setErr(null); setDialog("commission"); }}>Change commission</Button>
        {p.status === "paused" ? (
          <Button kind="secondary" size="md" className="h-12" loading={busy === "resume"} onClick={() => run("resume", () => api(`/admin/partners/${p.id}/resume`, { method: "POST" }), `${p.name} is live again`)}>Resume</Button>
        ) : (
          <Button kind="secondary" size="md" className="h-12" onClick={() => { setReason(""); setErr(null); setDialog("pause"); }}>Pause</Button>
        )}
      </Header>
      <Page>
        {err && !dialog && <ErrorLine>{err}</ErrorLine>}
        {change && (
          <div className="flex flex-col gap-3">
            <Banner tone="warn" icon="report" title="They want to change their bank account">
              {change.bankName}, {change.accountName}{change.last4 ? ` (ending ${change.last4})` : ""}. Until you approve it, payouts keep going to the old account.
            </Banner>
            <div className="flex gap-2">
              <Button size="md" className="h-12" loading={busy === "approve"} onClick={() => run("approve", () => api(`/admin/partners/${p.id}/bank-change/${change.id}/approve`, { method: "POST" }), "Bank account changed")}>Approve change</Button>
              <Button kind="secondary" size="md" className="h-12" loading={busy === "reject"} onClick={() => run("reject", () => api(`/admin/partners/${p.id}/bank-change/${change.id}/reject`, { method: "POST" }), "Change refused")}>Refuse</Button>
            </div>
          </div>
        )}
        {p.status === "paused" && p.pausedReason && <Banner tone="info" icon="pause" title="Paused">{p.pausedReason}</Banner>}

        <Stats>
          <Stat label="Students" value={(cycle?.students ?? 0).toLocaleString()} />
          <Stat label={`Paying this ${cycleName}`} value={(cycle?.paying ?? 0).toLocaleString()} />
          <Stat label={`This ${cycleName}`} value={naira(cycle?.earnedNaira ?? 0)} />
          <Stat label="All time" value={naira(allTime)} />
        </Stats>

        <div className="grid items-start gap-5 lg:grid-cols-[1.5fr_1fr]">
          <Panel title="Commission">
            {commissions.length ? (
              <Table cols={[{ label: "Student" }, { label: "Date" }, { label: "Paid", align: "right" }, { label: "Theirs", align: "right" }, { label: <span className="sr-only">Status</span> }]} minWidth={480}>
                {commissions.map((c) => (
                  <Row key={c.id} onClick={c.status === "paid" ? () => { setReversing(c); setErr(null); setDialog("reverse"); } : undefined} label={c.status === "paid" ? `Reverse commission for ${c.student ?? c.firstName}` : undefined}>
                    <Cell strong>{c.student ?? c.firstName}</Cell>
                    <Cell>{dayMonth(c.at)}</Cell>
                    <Cell align="right">{naira(c.paidNaira)}</Cell>
                    <Cell align="right">{naira(c.commissionNaira)}</Cell>
                    <Cell><Status s={c.status} /></Cell>
                  </Row>
                ))}
              </Table>
            ) : (
              <p className="text-[15px] text-ink2">No payments yet. Commission shows up here when a student they brought pays.</p>
            )}
          </Panel>
          <div className="flex flex-col gap-5">
            <Panel title={p.kind === "centre" ? "Staff" : "Account"}>
              {staff.length ? (
                <ul className="flex flex-col">
                  {staff.map((s) => (
                    <li key={s.id} className="flex items-center gap-3 border-b border-line py-3 last:border-b-0">
                      <Avatar name={s.name} size={40} />
                      <div className="flex min-w-0 flex-col">
                        <strong className="text-[15px]">{s.name}</strong>
                        <span className="text-[14px] text-ink2">{s.role === "owner" ? "Owner" : s.stages?.length ? s.stages.join(", ") : "Tutor"}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-[15px] text-ink2">{p.contactName ? `${p.contactName} hasn't opened the setup link yet.` : "Nobody has signed in yet."}</p>
              )}
            </Panel>
            <Panel title="Payouts">
              {data.bank ? (
                <p className="text-[15px]">{data.bank.bankName}, {data.bank.accountName}, ending {data.bank.last4}. {naira(p.commissionNaira)} per payment, split by Paystack.</p>
              ) : (
                <p className="text-[15px] text-ink2">No bank account yet. Nothing is paid until they add one.</p>
              )}
            </Panel>
          </div>
        </div>
      </Page>

      <Dialog open={dialog === "commission"} onClose={() => setDialog(null)} label="Change commission">
        <h2 className="font-display text-[26px] leading-tight font-extrabold">Change commission</h2>
        <Field label="Per payment" hint="Applies to payments from now on. Paid commission doesn't change.">
          <input value={amount ? `₦${Number(amount).toLocaleString()}` : ""} onChange={(e) => setAmount(e.target.value.replace(/[^\d]/g, "").slice(0, 6))} inputMode="numeric" className={inputCls} autoFocus />
        </Field>
        {err && <ErrorLine>{err}</ErrorLine>}
        <div className="flex gap-2">
          <Button size="md" className="h-12" disabled={!Number(amount) || Number(amount) === p.commissionNaira} loading={busy === "commission"} working="Saving" onClick={() => run("commission", () => api(`/admin/partners/${p.id}`, { method: "PATCH", body: { commissionNaira: Number(amount) } }), "Commission changed")}>Save</Button>
          <Button kind="quiet" size="md" className="h-12" onClick={() => setDialog(null)}>Cancel</Button>
        </div>
      </Dialog>

      <Dialog open={dialog === "pause"} onClose={() => setDialog(null)} label={`Pause ${p.name}`}>
        <h2 className="font-display text-[26px] leading-tight font-extrabold">Pause {p.name}?</h2>
        <p className="text-[15px] leading-relaxed text-ink2">Their link stops bringing new students and no commission is paid until you resume. Students they already brought keep everything.</p>
        <Field label="Why (only admins see this)">
          <input value={reason} onChange={(e) => setReason(e.target.value)} className={inputCls} />
        </Field>
        {err && <ErrorLine>{err}</ErrorLine>}
        <div className="flex gap-2">
          <Button kind="danger" size="md" className="h-12" loading={busy === "pause"} working="Pausing" onClick={() => run("pause", () => api(`/admin/partners/${p.id}/pause`, { method: "POST", body: { reason: reason.trim() || undefined } }), `${p.name} is paused`)}>Pause</Button>
          <Button kind="quiet" size="md" className="h-12" onClick={() => setDialog(null)}>Cancel</Button>
        </div>
      </Dialog>

      <Dialog open={dialog === "reverse"} onClose={() => setDialog(null)} label="Reverse this commission">
        <h2 className="font-display text-[26px] leading-tight font-extrabold">Reverse this commission?</h2>
        <p className="text-[15px] leading-relaxed text-ink2">
          {naira(reversing?.commissionNaira)} for {reversing?.student ?? reversing?.firstName}&apos;s payment on {dayMonth(reversing?.at)}. Use this when the payment was refunded.
        </p>
        {err && <ErrorLine>{err}</ErrorLine>}
        <div className="flex gap-2">
          <Button kind="danger" size="md" className="h-12" loading={busy === "reverse"} working="Reversing" onClick={() => reversing && run("reverse", () => api(`/admin/commissions/${reversing.id}/reverse`, { method: "POST" }), "Commission reversed")}>Reverse</Button>
          <Button kind="quiet" size="md" className="h-12" onClick={() => setDialog(null)}>Cancel</Button>
        </div>
      </Dialog>

      {link && <SetupLinkDialog open onClose={() => setLink(null)} link={link} firstName={p.contactName?.split(/\s+/)[0] ?? p.name} email={p.contactEmail} partnerName={p.name} emailed={emailed} />}
    </>
  );
}
