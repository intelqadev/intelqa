"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useApi } from "@/lib/use-api";
import { useOnline } from "@/lib/use-online";
import { longDate, naira } from "@/lib/premium";
import { Perks } from "@/components/premium";
import { AppBar, Banner, Card, EmptyState, Skeleton } from "@/components/ui/kit";
import { Button, ButtonLink } from "@/components/ui/button";
import { FREE } from "@/shared/game";

type Premium = {
  full: boolean;
  until: string | null;
  limitsOn: boolean;
  plan: { id: string; name: string; priceNaira: number; endsOn: string } | null;
  canPay: boolean;
  needsEmail: boolean;
};

export default function PremiumPage() {
  return (
    <Suspense>
      <PremiumScreen />
    </Suspense>
  );
}

function PremiumScreen() {
  const reference = useSearchParams().get("reference");
  const { refresh } = useAuth();
  const online = useOnline();
  const { data, error, reload } = useApi<Premium>("/premium");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function pay(planId: string) {
    setBusy(true);
    setErr(null);
    try {
      const r = await api<{ url: string }>("/premium/checkout", { method: "POST", body: { planId, email: email.trim() || undefined } });
      window.location.assign(r.url);
    } catch (e) {
      setErr((e as ApiError).message);
      setBusy(false);
    }
  }

  // Keyed by payment, so a second payment in the same visit is checked afresh.
  const returned = reference ? <Returned key={reference} reference={reference} onPaid={() => { reload(); refresh(); }} /> : null;

  if (!data) {
    return (
      <>
        <AppBar title="Premium" />
        <main className="flex flex-col gap-5 px-5 pt-2">
          {returned}
          {error ? (
            <EmptyState glyph={online ? "alert" : "offline"} title={online ? "Couldn't load Premium" : "You're offline"}>{online ? error.message : "You'll need data to see or buy Premium."}</EmptyState>
          ) : (
            <Skeleton className="h-60 rounded-3xl" />
          )}
        </main>
      </>
    );
  }

  const { plan, until, limitsOn, canPay } = data;
  return (
    <>
      <AppBar title="Premium" />
      <main className="flex flex-col gap-7 px-5 pt-2 pb-6">
        {returned}
        <div className="flex flex-col gap-3 rounded-3xl bg-accent p-7 text-on-accent">
          {until ? (
            <>
              <strong className="font-display text-[34px] leading-[1.05] font-extrabold">You&apos;re on Premium</strong>
              <span className="text-[15px] opacity-90">Everything is open until {longDate(until)}.</span>
            </>
          ) : !limitsOn ? (
            <>
              <strong className="font-display text-[34px] leading-[1.05] font-extrabold">Everything is free for now</strong>
              <span className="text-[15px] opacity-90">Every feature is open to every student. There&apos;s nothing to pay.</span>
            </>
          ) : plan ? (
            <>
              <span className="text-[15px] opacity-90">{plan.name}</span>
              <strong className="font-display text-[46px] leading-none font-extrabold">{naira(plan.priceNaira)}</strong>
              <span className="text-[15px] opacity-90">One payment for all your courses, until {longDate(plan.endsOn)}. It doesn&apos;t renew by itself.</span>
            </>
          ) : (
            <strong className="font-display text-[34px] leading-[1.05] font-extrabold">Not on sale right now</strong>
          )}
        </div>

        {/* Already paid up, and the next semester is open */}
        {until && plan && canPay && <Banner tone="accent" icon="calendar">{plan.name} is on sale: {naira(plan.priceNaira)}, until {longDate(plan.endsOn)}.</Banner>}

        <section className="flex flex-col gap-4">
          <span className="label">What you get</span>
          <Perks />
        </section>

        {limitsOn && !until && (
          <Card className="flex flex-col gap-2 p-5">
            <strong className="text-[15px]">Always free</strong>
            <span className="text-sm leading-relaxed text-ink2">
              The daily quiz, the first quiz in each course with its explanations, {FREE.drillsPerDay} drills a day, {FREE.asks} question to Ask, leaderboards, streaks and friend challenges.
            </span>
          </Card>
        )}
        {err && <Banner tone="bad" icon="alert">{err}</Banner>}
      </main>
      {plan && canPay ? (
        <form className="flex flex-col gap-3 px-5 pb-6" onSubmit={(e) => { e.preventDefault(); void pay(plan.id); }}>
          {data.needsEmail && (
            <label className="flex flex-col gap-2 text-sm font-semibold">
              Email for your receipt
              <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" className="h-12 rounded-xl border-[1.5px] border-line bg-surface px-4 text-[15px] font-normal outline-none focus:border-accent" />
            </label>
          )}
          <Button type="submit" full loading={busy} disabled={!online}>Pay {naira(plan.priceNaira)}</Button>
          <span className="text-center text-[13px] text-ink2">Card, bank transfer or USSD, through Paystack.</span>
        </form>
      ) : limitsOn && !data.full ? (
        <div className="px-5 pb-6"><Banner icon="info">Payment isn&apos;t open yet. Check back soon.</Banner></div>
      ) : null}
    </>
  );
}

/** Back from Paystack: checks the payment right away, so nobody waits for Premium they've paid for. */
function Returned({ reference, onPaid }: { reference: string; onPaid: () => void }) {
  const router = useRouter();
  const [state, setState] = useState<"checking" | "paid" | "pending" | "failed" | { error: string }>("checking");
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let gone = false;
    api<{ status: "paid" | "pending" | "failed" }>("/premium/confirm", { method: "POST", body: { reference } }).then(
      (r) => {
        if (gone) return;
        setState(r.status);
        if (r.status === "paid") onPaid();
      },
      (e) => !gone && setState({ error: (e as ApiError).message }),
    );
    return () => {
      gone = true;
    };
    // onPaid changes every render; the check belongs to the payment and the retry button only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reference, tick]);

  const again = <button className="font-bold whitespace-nowrap" onClick={() => { setState("checking"); setTick((t) => t + 1); }}>Check again</button>;
  if (state === "checking") return <Banner icon="clock">Checking your payment…</Banner>;
  if (state === "paid") {
    return (
      <div className="flex flex-col gap-3">
        <Banner tone="ok" icon="check" action={<button aria-label="Dismiss" className="font-bold" onClick={() => router.replace("/me/premium")}>OK</button>}>Payment received. Premium is on.</Banner>
        <ButtonLink href="/practise" full>Start practising</ButtonLink>
      </div>
    );
  }
  if (state === "pending") return <Banner tone="warn" icon="clock" action={again}>Paystack hasn&apos;t confirmed this payment yet. Bank transfers can take a few minutes. Don&apos;t pay twice: Premium switches on by itself.</Banner>;
  if (state === "failed") return <Banner tone="bad" icon="alert" action={again}>That payment didn&apos;t go through. If money left your account, check again in a few minutes.</Banner>;
  return <Banner tone="bad" icon="alert" action={again}>{state.error}</Banner>;
}
