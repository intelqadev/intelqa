"use client";
import { useState } from "react";
import { api, ApiError } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { longDate, naira } from "@/lib/premium";
import { FREE, PREMIUM_PRICE_NAIRA } from "@/shared/game";
import { Gate } from "@/components/gate";
import { Field, Header, Panel, Status, ago, inputCls } from "@/components/admin/kit";
import { Banner, Dialog, Skeleton, useToast } from "@/components/ui/kit";
import { Button } from "@/components/ui/button";

type Plan = { id: string; name: string; priceNaira: number; endsOn: string; onSale: boolean; ended: boolean; paid: number; naira: number };
type Data = {
  limitsOn: boolean;
  paymentsReady: boolean;
  students: number;
  plans: Plan[];
  payments: { id: string; reference: string; amountNaira: number; status: "pending" | "paid" | "failed"; channel: string | null; note: string | null; createdAt: string; plan: string; student: string | null; contact: string | null }[];
  grants: { id: string; source: "paystack" | "admin"; until: string; note: string | null; revokedAt: string | null; createdAt: string; student: string | null; contact: string | null }[];
};
type Run = (key: string, method: string, path: string, body?: unknown, ok?: string) => Promise<boolean>;

export default function AdminPremiumPage() {
  return (
    <Gate need="super">
      <AdminPremium />
    </Gate>
  );
}

/** Semesters, the launch switch, payments and who has Premium. Super admins only. */
function AdminPremium() {
  const { data, error, reload } = useApi<Data>("/admin/premium");
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [launch, setLaunch] = useState(false);
  const [end, setEnd] = useState<Data["grants"][number] | null>(null);
  const toast = useToast();

  const run: Run = async (key, method, path, body, ok) => {
    setBusy(key);
    setErr(null);
    setLaunch(false);
    setEnd(null);
    try {
      await api(`/admin/premium${path}`, { method, body });
      if (ok) toast.show(ok);
      reload();
      return true;
    } catch (e) {
      setErr((e as ApiError).message);
      return false;
    } finally {
      setBusy(null);
    }
  };

  if (!data) return <><Header title="Premium" /><main className="px-5 sm:px-8 lg:px-12">{error ? <Banner tone="bad" icon="alert">{error.message}</Banner> : <Skeleton className="h-60 rounded-2xl" />}</main></>;
  const onSale = data.plans.find((p) => p.onSale);

  return (
    <>
      <Header title="Premium" />
      <main className="flex flex-col gap-10 px-5 py-8 sm:px-8 lg:px-12">
        {err && <Banner tone="bad" icon="alert">{err}</Banner>}

        <Panel className="flex flex-col gap-5 p-6 lg:p-8">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex min-w-[260px] flex-1 flex-col gap-1.5">
              <strong className="font-display text-2xl">{data.limitsOn ? "Free limits are on" : "Free limits are off"}</strong>
              <span className="text-[15px] leading-relaxed text-ink2">
                {data.limitsOn
                  ? `Free students get the daily quiz, the first quiz in each course and ${FREE.drillsPerDay} drills a day. ${data.students} ${data.students === 1 ? "person has" : "people have"} Premium.`
                  : "Every student has every feature, and nobody is asked to pay."}
              </span>
            </div>
            {data.limitsOn ? (
              <Button kind="outline" size="md" loading={busy === "limits"} onClick={() => run("limits", "PATCH", "", { limitsOn: false }, "Everything is open to everyone")}>Turn limits off</Button>
            ) : (
              <Button size="md" disabled={!onSale} loading={busy === "limits"} onClick={() => setLaunch(true)}>Turn limits on</Button>
            )}
          </div>
          {!onSale && <Banner icon="info">Add a semester below and put it on sale first.</Banner>}
          {!data.paymentsReady && <Banner tone="warn" icon="alert">Payments aren&apos;t connected: PAYSTACK_SECRET_KEY isn&apos;t set. Until it is, Premium can only be given by hand.</Banner>}
        </Panel>

        <section className="flex flex-col gap-4">
          <span className="label">Semesters</span>
          {data.plans.map((p) => <PlanRow key={p.id} p={p} busy={busy} run={run} />)}
          <NewPlan busy={busy === "plan"} run={run} />
        </section>

        <section className="flex flex-col gap-4">
          <span className="label">Give Premium by hand</span>
          <Give plans={data.plans.filter((p) => !p.ended)} busy={busy === "give"} run={run} />
        </section>

        <section className="flex flex-col gap-4">
          <span className="label">Who has Premium</span>
          <Panel>
            {data.grants.map((g) => {
              const over = !!g.revokedAt || new Date(g.until) < new Date();
              return (
                <div key={g.id} className={`flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-line2 px-5 py-4 text-sm last:border-0 ${over ? "opacity-60" : ""}`}>
                  <span className="flex min-w-[200px] flex-1 flex-col"><strong>{g.student}</strong><span className="text-xs text-ink3">{g.contact}</span></span>
                  <span className="text-ink2">{g.source === "paystack" ? "Paid" : `Given${g.note ? ` · ${g.note}` : ""}`}</span>
                  <span className="text-ink2">{g.revokedAt ? "Ended early" : `Until ${longDate(g.until)}`}</span>
                  {!over && <Button kind="dangerGhost" size="sm" disabled={!!busy} onClick={() => setEnd(g)}>End now</Button>}
                </div>
              );
            })}
            {!data.grants.length && <span className="block p-6 text-sm text-ink2">Nobody yet.</span>}
          </Panel>
        </section>

        <section className="flex flex-col gap-4">
          <span className="label">Latest payments</span>
          <Panel>
            {data.payments.map((p) => (
              <div key={p.id} className="flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-line2 px-5 py-4 text-sm last:border-0">
                <span className="flex min-w-[200px] flex-1 flex-col"><strong>{p.student}</strong><span className="font-mono text-xs break-all text-ink3">{p.reference}</span></span>
                <span>{naira(p.amountNaira)}</span>
                <span className="text-ink2">{ago(p.createdAt)}</span>
                <Status s={p.status === "paid" ? "approved" : p.status === "failed" ? "failed" : "draft"}>{p.status.toUpperCase()}</Status>
                {p.status !== "paid" && <Button kind="outline" size="sm" loading={busy === p.id} disabled={!data.paymentsReady} onClick={() => run(p.id, "POST", `/payments/${p.reference}/check`, undefined, "Checked with Paystack")}>Check again</Button>}
                {p.note && <span className="w-full text-xs text-ink3">{p.note}</span>}
              </div>
            ))}
            {!data.payments.length && <span className="block p-6 text-sm text-ink2">No payments yet.</span>}
          </Panel>
        </section>
      </main>

      <Dialog open={launch} onClose={() => setLaunch(false)} label="Turn limits on?">
        <strong className="font-display text-2xl leading-tight">Start charging for Premium?</strong>
        <span className="text-[15px] leading-relaxed text-ink2">
          Every student without Premium moves to the free plan straight away. {onSale && `They can buy ${onSale.name} for ${naira(onSale.priceNaira)}.`} They aren&apos;t sent a message about it.
        </span>
        {!data.paymentsReady && <Banner tone="bad" icon="alert">Payments aren&apos;t connected, so nobody can buy it yet.</Banner>}
        <Button full onClick={() => run("limits", "PATCH", "", { limitsOn: true }, "Free limits are on")}>Turn limits on</Button>
        <Button kind="ghost" full onClick={() => setLaunch(false)}>Not yet</Button>
      </Dialog>
      <Dialog open={!!end} onClose={() => setEnd(null)} label="End Premium?">
        <strong className="font-display text-2xl leading-tight">End {end?.student}&apos;s Premium?</strong>
        <span className="text-[15px] leading-relaxed text-ink2">They go back to the free plan now.{end?.source === "paystack" ? " This doesn't refund them: do that in Paystack." : ""}</span>
        <Button kind="danger" full onClick={() => end && run("end", "DELETE", `/grants/${end.id}`, undefined, "Premium ended")}>End Premium</Button>
        <Button kind="ghost" full onClick={() => setEnd(null)}>Cancel</Button>
      </Dialog>
      {toast.node}
    </>
  );
}

function PlanRow({ p, busy, run }: { p: Plan; busy: string | null; run: Run }) {
  const [editing, setEditing] = useState(false);
  const [price, setPrice] = useState(String(p.priceNaira));
  const [endsOn, setEndsOn] = useState(p.endsOn);
  return (
    <Panel className={`flex flex-col gap-5 p-5 ${p.ended ? "opacity-60" : ""}`}>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3 text-sm">
        <span className="flex min-w-[220px] flex-1 flex-col gap-0.5"><strong className="text-[15px]">{p.name}</strong><span className="text-ink2">{naira(p.priceNaira)} · {p.ended ? "ended" : "until"} {longDate(p.endsOn)}</span></span>
        <span className="text-ink2">{p.paid} paid · {naira(p.naira)}</span>
        {p.onSale && <Status s="live">ON SALE</Status>}
        {!p.ended && <Button kind="ghost" size="sm" onClick={() => setEditing(!editing)}>{editing ? "Close" : "Edit"}</Button>}
        {!p.ended && <Button kind={p.onSale ? "outline" : "primary"} size="sm" loading={busy === p.id} onClick={() => run(p.id, "PATCH", `/plans/${p.id}`, { onSale: !p.onSale })}>{p.onSale ? "Take off sale" : "Put on sale"}</Button>}
      </div>
      {editing && (
        <form className="flex flex-wrap items-end gap-4" onSubmit={async (e) => { e.preventDefault(); if (await run(`edit-${p.id}`, "PATCH", `/plans/${p.id}`, { priceNaira: Number(price), endsOn }, "Semester updated")) setEditing(false); }}>
          <Field label="Price (₦)"><input type="number" min={100} max={50000} required value={price} onChange={(e) => setPrice(e.target.value)} className={`${inputCls} w-36`} /></Field>
          <Field label="Last day"><input type="date" required value={endsOn} onChange={(e) => setEndsOn(e.target.value)} className={inputCls} /></Field>
          <Button type="submit" size="md" loading={busy === `edit-${p.id}`}>Save</Button>
          <span className="w-full text-xs text-ink3">A new price only affects new payments. A later last day extends everyone who already has this semester.</span>
        </form>
      )}
    </Panel>
  );
}

function NewPlan({ busy, run }: { busy: boolean; run: Run }) {
  const [name, setName] = useState("");
  const [price, setPrice] = useState(String(PREMIUM_PRICE_NAIRA));
  const [endsOn, setEndsOn] = useState("");
  return (
    <form
      className="flex flex-wrap items-end gap-4 rounded-[18px] border border-dashed border-line p-5"
      onSubmit={async (e) => {
        e.preventDefault();
        if (await run("plan", "POST", "/plans", { name, priceNaira: Number(price), endsOn }, "Semester added")) {
          setName("");
          setEndsOn("");
        }
      }}
    >
      <div className="min-w-[240px] flex-1"><Field label="Semester"><input required minLength={3} maxLength={80} placeholder="2026/2027 first semester" value={name} onChange={(e) => setName(e.target.value)} className={inputCls} /></Field></div>
      <Field label="Price (₦)"><input type="number" min={100} max={50000} required value={price} onChange={(e) => setPrice(e.target.value)} className={`${inputCls} w-36`} /></Field>
      <Field label="Last day"><input type="date" required value={endsOn} onChange={(e) => setEndsOn(e.target.value)} className={inputCls} /></Field>
      <Button type="submit" size="md" kind="outline" icon="plus" loading={busy}>Add semester</Button>
    </form>
  );
}

function Give({ plans, busy, run }: { plans: Plan[]; busy: boolean; run: Run }) {
  const [contact, setContact] = useState("");
  const [picked, setPicked] = useState("");
  const [note, setNote] = useState("");
  const planId = picked || (plans.find((p) => p.onSale) ?? plans[0])?.id || "";
  if (!plans.length) return <span className="text-sm text-ink2">Add a semester first.</span>;
  return (
    <form
      className="flex flex-wrap items-end gap-4 rounded-[18px] border border-line bg-surface p-5"
      onSubmit={async (e) => {
        e.preventDefault();
        if (await run("give", "POST", "/grants", { contact, planId, note: note || undefined }, "Premium given")) {
          setContact("");
          setNote("");
        }
      }}
    >
      <div className="min-w-[220px] flex-1"><Field label="Student's email or phone"><input required minLength={5} value={contact} onChange={(e) => setContact(e.target.value)} className={inputCls} /></Field></div>
      <Field label="Semester"><select value={planId} onChange={(e) => setPicked(e.target.value)} className={inputCls}>{plans.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>
      <div className="min-w-[180px] flex-1"><Field label="Why (optional)"><input maxLength={200} placeholder="Bank transfer, course rep…" value={note} onChange={(e) => setNote(e.target.value)} className={inputCls} /></Field></div>
      <Button type="submit" size="md" loading={busy}>Give Premium</Button>
    </form>
  );
}
