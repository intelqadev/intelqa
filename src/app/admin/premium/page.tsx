"use client";
import { useState } from "react";
import { api } from "@/lib/api";
import { Gate } from "@/components/gate";
import { Action, Cell, ErrorLine, Field, Header, Hero, LoadError, Page, Panel, Row, Select, Status, Table, TableSkeleton, dayMonth, errText, inputCls, naira } from "@/components/admin/kit";
import { PATHS, planName, usePremium, type Grant, type Plan } from "@/components/admin/premium-bits";
import { Banner, Dialog, useToast } from "@/components/ui/kit";
import { Button } from "@/components/ui/button";

export default function AdminPremiumPage() {
  return (
    <Gate need="super">
      <AdminPremium />
    </Gate>
  );
}

/** K37 plans per path, K38 start charging, K40 give Premium by hand. Super admins only. */
function AdminPremium() {
  const { data, error, reload } = usePremium();
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [launch, setLaunch] = useState(false);
  const [give, setGive] = useState(false);
  const [edit, setEdit] = useState<Plan | null>(null);
  const [end, setEnd] = useState<Grant | null>(null);
  const toast = useToast();

  /** Runs a change against /admin/premium; returns false (and shows why) when it fails. */
  async function run(key: string, method: string, path: string, body?: unknown, ok?: string) {
    setBusy(key);
    setErr(null);
    try {
      await api(`/admin/premium${path}`, { method, body });
      if (ok) toast.show(ok);
      reload();
      return true;
    } catch (e) {
      setErr(errText(e));
      return false;
    } finally {
      setBusy(null);
    }
  }

  async function checkAll() {
    const open = (data?.payments ?? []).filter((p) => p.status !== "paid");
    setBusy("check");
    setErr(null);
    try {
      for (const p of open) await api(`/admin/premium/payments/${p.reference}/check`, { method: "POST" });
      toast.show("Checked with Paystack");
      reload();
    } catch (e) {
      setErr(errText(e));
    } finally {
      setBusy(null);
    }
  }

  const header = (
    <Header title="Premium">
      <Button kind="secondary" size="md" className="h-12" disabled={!data} onClick={() => setGive(true)}>Give Premium</Button>
      <Action href="/admin/premium/new" icon="plus">Add a plan</Action>
    </Header>
  );

  if (!data) {
    return (
      <>
        {header}
        <Page>{error ? <LoadError onRetry={reload} /> : <TableSkeleton rows={4} />}</Page>
      </>
    );
  }

  const onSale = data.plans.some((p) => p.onSale);
  const live = data.grants.filter((g) => !g.revokedAt && new Date(g.until) >= new Date());
  const toFree = data.totalStudents != null ? Math.max(0, data.totalStudents - data.students) : null;

  return (
    <>
      {header}
      <Page>
        {err && <ErrorLine>{err}</ErrorLine>}
        <div className="flex flex-wrap items-center gap-4 rounded-[20px] bg-raised px-5 py-4">
          <div className="flex min-w-[220px] flex-1 flex-col gap-0.5">
            <strong className="text-[18px]">{data.limitsOn ? "Free limits are on" : "Free limits are off"}</strong>
            <span className="text-[15px] text-ink2">
              {data.limitsOn ? `Students without Premium are on the free plan. ${data.students.toLocaleString()} ${data.students === 1 ? "person has" : "people have"} Premium.` : "Everyone has everything for now."}
            </span>
          </div>
          {data.limitsOn ? (
            <Button kind="secondary" size="md" className="h-12" loading={busy === "limits"} onClick={() => run("limits", "PATCH", "", { limitsOn: false }, "Everything is open to everyone")}>Turn off</Button>
          ) : (
            <Button size="md" className="h-12" disabled={!onSale} onClick={() => setLaunch(true)}>Turn on</Button>
          )}
        </div>
        {!onSale && !data.limitsOn && <Banner icon="info">Put a plan on sale before you turn the limits on.</Banner>}
        {!data.paymentsReady && <Banner tone="warn" icon="report" title="Payments aren't connected">PAYSTACK_SECRET_KEY isn&apos;t set. Until it is, Premium can only be given by hand.</Banner>}

        {!data.plans.length ? (
          <Hero glyph="gem" title="Add your first plan" action={<Action href="/admin/premium/new">Add a plan</Action>}>
            One plan is on sale per path: a semester, a UTME year or an exam diet.
          </Hero>
        ) : (
          <Table cols={[{ label: "Plan" }, { label: "Path" }, { label: "Price", align: "right" }, { label: "Runs" }, { label: "Paid", align: "right" }, { label: "Total", align: "right" }, { label: "Status" }]} minWidth={820}>
            {data.plans.map((p) => (
              <Row key={p.id} onClick={() => setEdit(p)} label={`Edit ${planName(p)}`}>
                <Cell strong>{planName(p)}</Cell>
                <Cell>{PATHS[p.path ?? "university"].label}{p.path !== "professional" && p.path !== "jamb" && <span className="block text-[13px] text-ink3">{p.institution ?? "All universities"}</span>}</Cell>
                <Cell align="right">{naira(p.priceNaira)}</Cell>
                <Cell>{p.startsOn ? `${dayMonth(p.startsOn)} to ` : ""}{dayMonth(p.endsOn)}</Cell>
                <Cell align="right">{p.paid.toLocaleString()}</Cell>
                <Cell align="right">{naira(p.naira)}</Cell>
                <Cell><Status s={p.ended ? "ended" : p.onSale ? "on" : "draft"}>{p.ended ? "Ended" : p.onSale ? "On sale" : "Draft"}</Status></Cell>
              </Row>
            ))}
          </Table>
        )}

        <div className="grid items-start gap-5 lg:grid-cols-2 lg:gap-6">
          <Panel title="Latest payments">
            {!data.payments.length ? (
              <p className="text-[15px] text-ink2">No payments yet.</p>
            ) : (
              <>
                <Table cols={[{ label: "Student" }, { label: "Amount", align: "right" }, { label: <span className="sr-only">Status</span> }]} minWidth={360}>
                  {data.payments.slice(0, 8).map((p) => (
                    <Row key={p.id}>
                      <Cell strong>
                        {p.student}
                        {p.note && <span className="block text-[13px] font-normal text-ink3">{p.note}</span>}
                      </Cell>
                      <Cell align="right">{naira(p.amountNaira)}</Cell>
                      <Cell><Status s={p.status === "paid" ? "paid" : p.status === "failed" ? "failed" : "unverified"}>{p.status === "paid" ? "Paid" : p.status === "failed" ? "Failed" : "Checking"}</Status></Cell>
                    </Row>
                  ))}
                </Table>
                {data.payments.some((p) => p.status !== "paid") && (
                  <Button kind="secondary" full size="md" className="h-12" loading={busy === "check"} working="Checking" disabled={!data.paymentsReady} onClick={checkAll}>Check again</Button>
                )}
              </>
            )}
          </Panel>
          <Panel title="Who has Premium">
            {!live.length ? (
              <p className="text-[15px] text-ink2">Nobody yet.</p>
            ) : (
              <Table cols={[{ label: "Student" }, { label: "Until" }, { label: <span className="sr-only">End</span> }]} minWidth={360}>
                {live.slice(0, 12).map((g) => (
                  <Row key={g.id}>
                    <Cell strong>{g.student}</Cell>
                    <Cell>{dayMonth(g.until)}{g.source === "admin" ? ", given" : ""}</Cell>
                    <Cell align="right">
                      <button type="button" onClick={() => setEnd(g)} className="h-11 rounded-[10px] px-2 text-[14px] font-bold whitespace-nowrap hover:bg-raised">End now</button>
                    </Cell>
                  </Row>
                ))}
              </Table>
            )}
          </Panel>
        </div>
      </Page>

      <Dialog open={launch} onClose={() => setLaunch(false)} label="Start charging for Premium?">
        <h2 className="font-display text-[26px] leading-tight font-extrabold tracking-[-0.02em]">Start charging for Premium?</h2>
        <p className="text-[16px] leading-relaxed">
          Every student without Premium moves to the free plan straight away.{toFree != null ? ` That is ${toFree.toLocaleString()} ${toFree === 1 ? "person" : "people"} today.` : ""}
        </p>
        {!data.paymentsReady && <Banner tone="bad" icon="report">Payments aren&apos;t connected, so nobody can buy it yet.</Banner>}
        <div className="flex items-center gap-2">
          <Button size="md" className="h-12" loading={busy === "limits"} onClick={async () => { if (await run("limits", "PATCH", "", { limitsOn: true }, "Free limits are on")) setLaunch(false); }}>Start charging</Button>
          <Button kind="quiet" size="md" className="h-12" onClick={() => setLaunch(false)}>Not yet</Button>
        </div>
      </Dialog>

      {give && <GiveDialog plans={data.plans.filter((p) => !p.ended)} onClose={() => setGive(false)} onDone={(name) => { setGive(false); toast.show("Premium given", name ? `${name} gets a message that Premium is on.` : undefined); reload(); }} />}
      {edit && <EditPlan plan={edit} onClose={() => setEdit(null)} onDone={(msg) => { setEdit(null); toast.show(msg); reload(); }} />}

      <Dialog open={!!end} onClose={() => setEnd(null)} label="End Premium?">
        <h2 className="font-display text-[26px] leading-tight font-extrabold tracking-[-0.02em]">End {end?.student}&apos;s Premium?</h2>
        <p className="text-[16px] leading-relaxed text-ink2">They go back to the free plan now.{end?.source === "paystack" ? " This doesn't refund them: do that in Paystack." : ""}</p>
        <div className="flex items-center gap-2">
          <Button kind="danger" size="md" className="h-12" loading={busy === "end"} onClick={async () => { if (end && (await run("end", "DELETE", `/grants/${end.id}`, undefined, "Premium ended"))) setEnd(null); }}>End Premium</Button>
          <Button kind="quiet" size="md" className="h-12" onClick={() => setEnd(null)}>Cancel</Button>
        </div>
      </Dialog>
      {toast.node}
    </>
  );
}

/** K40 */
function GiveDialog({ plans, onClose, onDone }: { plans: Plan[]; onClose: () => void; onDone: (name: string | null) => void }) {
  const [contact, setContact] = useState("");
  const [picked, setPicked] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const planId = picked || (plans.find((p) => p.onSale) ?? plans[0])?.id || "";

  async function go() {
    setBusy(true);
    setErr(null);
    try {
      const r = await api<{ name: string | null }>("/admin/premium/grants", { method: "POST", body: { contact: contact.trim(), planId, note: note.trim() || undefined } });
      onDone(r?.name ?? null);
    } catch (e) {
      setErr(errText(e));
      setBusy(false);
    }
  }

  return (
    <Dialog open onClose={onClose} label="Give Premium">
      <h2 className="font-display text-[26px] leading-tight font-extrabold tracking-[-0.02em]">Give Premium</h2>
      {!plans.length ? (
        <p className="text-[16px] text-ink2">Add a plan first.</p>
      ) : (
        <>
          <Field label="Email or phone"><input value={contact} onChange={(e) => setContact(e.target.value)} className={inputCls} autoFocus autoComplete="off" /></Field>
          <Field label="Plan">
            <Select value={planId} onChange={(e) => setPicked(e.target.value)}>
              {plans.map((p) => <option key={p.id} value={p.id}>{planName(p)}</option>)}
            </Select>
          </Field>
          <Field label="Reason"><input value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} placeholder="Course rep" className={inputCls} /></Field>
          <p className="text-[14px] text-ink2">They get a message that Premium is on.</p>
        </>
      )}
      {err && <span className="text-[14px] font-semibold text-bad-text" role="alert">{err}</span>}
      <div className="flex items-center gap-2">
        <Button size="md" className="h-12" loading={busy} working="Giving" disabled={!plans.length || contact.trim().length < 5} onClick={go}>Give Premium</Button>
        <Button kind="quiet" size="md" className="h-12" onClick={onClose}>Cancel</Button>
      </div>
    </Dialog>
  );
}

/** Change a plan's price or last day, or put it on (or off) sale. */
function EditPlan({ plan, onClose, onDone }: { plan: Plan; onClose: () => void; onDone: (msg: string) => void }) {
  const [price, setPrice] = useState(String(plan.priceNaira));
  const [endsOn, setEndsOn] = useState(plan.endsOn.slice(0, 10));
  const [startsOn, setStartsOn] = useState(plan.startsOn?.slice(0, 10) ?? "");
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function patch(key: string, body: unknown, msg: string) {
    setBusy(key);
    setErr(null);
    try {
      await api(`/admin/premium/plans/${plan.id}`, { method: "PATCH", body });
      onDone(msg);
    } catch (e) {
      setErr(errText(e));
      setBusy(null);
    }
  }

  return (
    <Dialog open onClose={onClose} label={`Edit ${planName(plan)}`}>
      <h2 className="font-display text-[26px] leading-tight font-extrabold tracking-[-0.02em]">{planName(plan)}</h2>
      {plan.ended ? (
        <p className="text-[16px] text-ink2">This plan has ended. {plan.paid.toLocaleString()} paid, {naira(plan.naira)} in all.</p>
      ) : (
        <>
          <Field label="Price" hint="₦100 to ₦50,000"><input type="number" inputMode="numeric" min={100} max={50000} value={price} onChange={(e) => setPrice(e.target.value)} className={inputCls} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="First day"><input type="date" value={startsOn} onChange={(e) => setStartsOn(e.target.value)} className={inputCls} /></Field>
            <Field label="Last day"><input type="date" value={endsOn} onChange={(e) => setEndsOn(e.target.value)} className={inputCls} /></Field>
          </div>
          <p className="text-[14px] text-ink2">A new price only affects new payments. A later last day extends everyone who already has this plan.</p>
        </>
      )}
      {err && <span className="text-[14px] font-semibold text-bad-text" role="alert">{err}</span>}
      <div className="flex flex-wrap items-center gap-2">
        {!plan.ended && (
          <>
            <Button size="md" className="h-12" loading={busy === "save"} working="Saving" onClick={() => patch("save", { priceNaira: Number(price), endsOn, startsOn: startsOn || null }, "Plan saved")}>Save</Button>
            <Button kind="secondary" size="md" className="h-12" loading={busy === "sale"} onClick={() => patch("sale", { onSale: !plan.onSale }, plan.onSale ? "Taken off sale" : "On sale")}>{plan.onSale ? "Take off sale" : "Put on sale"}</Button>
          </>
        )}
        <Button kind="quiet" size="md" className="h-12" onClick={onClose}>{plan.ended ? "Close" : "Cancel"}</Button>
      </div>
    </Dialog>
  );
}
