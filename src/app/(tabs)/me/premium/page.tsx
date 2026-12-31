"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState, type ReactNode } from "react";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useApi } from "@/lib/use-api";
import { useOnline } from "@/lib/use-online";
import { longDate, naira, savedDiscount } from "@/lib/premium";
import { clearDiscount } from "@/lib/referral";
import { Skeleton } from "@/components/ui/kit";
import { Field } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Perks, cycleWord } from "@/components/premium";
import { AccountStyles, AppTop, BackButton, Empty, LoadError, Modal, Page, PageHead, Row, Section, Tile } from "@/components/account/ui";
import { readPremium, type MeX } from "@/components/account/types";
import { FREE } from "@/shared/game";

export default function PremiumPage() {
  return (
    <Suspense>
      <PremiumScreen />
    </Suspense>
  );
}

const PAYSTACK = "Card, bank transfer or USSD, through Paystack";

/** What the price card says under the price, per path. */
function coverLine(me: MeX | null, endsOn: string, opening: boolean) {
  const tail = opening ? "" : " It does not renew by itself.";
  if (me?.path === "professional") return `One payment for all your papers, until the diet ends.${tail}`;
  if (me?.path === "jamb") return `One payment for all ${me.courses.length || 4} subjects, for 12 months.${tail}`;
  return `One payment for all your courses, until ${longDate(endsOn)}.${tail}`;
}

/** J2–J10, J12 and the payment checks (J6, J7, J7b) after Paystack sends the student back. */
function PremiumScreen() {
  const reference = useSearchParams().get("reference");
  const { me: raw, refresh } = useAuth();
  const me = raw as MeX | null;
  const online = useOnline();
  const [code] = useState(savedDiscount);
  const { data: rawData, error, reload } = useApi<Parameters<typeof readPremium>[0]>(`/premium${code ? `?discount=${encodeURIComponent(code)}` : ""}`);
  const data = rawData ? readPremium(rawData) : null;
  const [email, setEmail] = useState("");
  const [opening, setOpening] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [changed, setChanged] = useState<{ priceNaira: number; label: string | null } | null>(null);
  const [codeOpen, setCodeOpen] = useState(false);

  if (reference) {
    // Keyed by payment, so a second payment in the same visit is checked afresh.
    return <PaymentCheck key={reference} reference={reference} amount={data ? (data.discount?.priceNaira ?? data.plan?.priceNaira ?? null) : null} onPaid={() => { clearDiscount(); reload(); refresh(); }} />;
  }

  async function pay(planId: string) {
    setOpening(true);
    setErr(null);
    setChanged(null);
    try {
      const r = await api<{ url: string }>("/premium/checkout", { method: "POST", body: { planId, discountCode: data?.discount?.code ?? undefined, email: email.trim() || undefined } });
      window.location.assign(r.url);
    } catch (e) {
      const ae = e as ApiError;
      setOpening(false);
      if (ae.status === 409) {
        // The price moved since the page loaded (an offer ended): say so before charging anything.
        const fresh = await api<Parameters<typeof readPremium>[0]>("/premium").then(readPremium).catch(() => null);
        if (data?.discount) clearDiscount();
        setChanged({ priceNaira: fresh?.plan?.priceNaira ?? data?.plan?.priceNaira ?? 0, label: data?.discount?.label ?? null });
        reload();
      } else setErr(ae.message);
    }
  }

  if (!data) {
    return (
      <Page width="wide">
        <PageHead title="Premium" />
        {error ? (
          !online ? (
            <Empty glyph="offline" tone="raised" title="Premium needs data">Connect to see or buy Premium. Your free practice works offline.</Empty>
          ) : (
            <div className="pt-6"><LoadError title="Premium did not load" message={error.message} onRetry={reload} /></div>
          )
        ) : (
          <Skeleton className="mt-6 h-[200px] rounded-[28px] lg:w-[584px]" />
        )}
      </Page>
    );
  }

  const { plan, active, discount } = data;
  const price = discount?.priceNaira ?? plan?.priceNaira ?? 0;
  // Before launch the server still lets admins pay, so they can try the real flow.
  const selling = data.limitsOn || data.canPay;
  const canBuy = selling && !active && !!plan && data.canPay;

  let hero: ReactNode;
  if (!selling) {
    hero = (
      <Card tone="sky">
        <strong className="font-display text-[52px] leading-[1.02] lg:text-[34px]">Everything is free for now</strong>
        <span className="pt-2 text-[19px] lg:text-[15px]">We will tell you before that changes.</span>
      </Card>
    );
  } else if (active) {
    hero = (
      <Card tone="navy">
        {active.label && <span className="text-[16px] font-bold lg:text-[12px]">{active.label}</span>}
        <strong className="pt-1 font-display text-[44px] leading-[1.02] lg:text-[32px]">You&apos;re on Premium</strong>
        <span className="pt-2 text-[19px] lg:text-[15px]">Until {longDate(active.until)}. It will not renew by itself.</span>
      </Card>
    );
  } else if (plan) {
    hero = (
      <Card tone="sky">
        <span className="text-[16px] font-bold lg:text-[12px]">{plan.label}</span>
        {discount ? (
          <>
            <span className="flex items-center gap-3 pt-2">
              <s className="text-[19px] font-bold lg:text-[15px]">{naira(plan.priceNaira)}</s>
              <span className="rounded-[8px] bg-navy px-2 py-1 text-[14px] font-bold text-white lg:text-[12px]">
                {discount.percentOff ? `${discount.percentOff}% off` : `${naira(discount.nairaOff ?? plan.priceNaira - discount.priceNaira)} off`}
              </span>
            </span>
            <strong className="font-display text-[52px] leading-none lg:text-[34px]">{naira(discount.priceNaira)}</strong>
            <span className="pt-3 text-[19px] leading-snug lg:text-[15px]">You save {naira(plan.priceNaira - discount.priceNaira)}. One payment {me?.path === "professional" ? "until the diet ends" : `until ${longDate(plan.endsOn)}`}.</span>
          </>
        ) : (
          <>
            <strong className="pt-1 font-display text-[52px] leading-none lg:text-[34px]">{naira(plan.priceNaira)}</strong>
            <span className="pt-3 text-[19px] leading-snug lg:text-[15px]">{plan.description ?? coverLine(me, plan.endsOn, opening)}</span>
          </>
        )}
      </Card>
    );
  } else {
    hero = (
      <Card tone="raised">
        <strong className="font-display text-[44px] leading-[1.02] lg:text-[32px]">Not on sale right now</strong>
        <span className="pt-2 text-[19px] lg:text-[15px]">Premium for the next {cycleWord(me?.path)} opens soon. Your free practice carries on.</span>
      </Card>
    );
  }

  const extras = (
    <>
      {opening && <p className="pt-5 text-[19px] leading-snug text-ink lg:text-[15px]">We are taking you to Paystack to pay. Come back to this page when you finish.</p>}
      {!opening && discount && canBuy && (
        <div className="mt-5 flex items-start gap-3 rounded-[20px] bg-ok-tint px-5 py-4">
          <span className="mt-0.5 text-ok-text"><Icon name="check" size={20} /></span>
          <span className="flex flex-col">
            <strong className="text-[17px] font-bold text-ok-text lg:text-[15px]">{discount.label} applied</strong>
            <span className="text-[15px] text-ink lg:text-[13px]">One discount per payment.</span>
          </span>
        </div>
      )}
      {!opening && data.partner && (
        <div className="flex items-center gap-4 pt-5">
          <span className="flex h-[52px] w-[52px] flex-none items-center justify-center rounded-full bg-sun text-[15px] font-bold text-navy" aria-hidden>{data.partner.initials}</span>
          <span className="flex flex-col">
            <strong className="text-[17px] font-bold text-ink lg:text-[15px]">Referred by {data.partner.name}</strong>
            <span className="text-[15px] text-ink2 lg:text-[13px]">This does not change your price</span>
          </span>
        </div>
      )}
      {!opening && canBuy && data.canAddPartner && !data.partner && (
        <div className="pt-4 lg:pt-3">
          <Button kind="quiet" full className="lg:w-auto lg:flex-none" onClick={() => setCodeOpen(true)}>Have a partner code?</Button>
        </div>
      )}
      {active && data.lastPayment && (
        <div className="pt-4">
          <Row title={`Receipt, ${naira(data.lastPayment.amountNaira)}`} sub={`Paid ${longDate(data.lastPayment.paidAt)}`} href={`mailto:support@intelqa.app?subject=${encodeURIComponent("Receipt for my Premium payment")}`} last />
        </div>
      )}
      {active && data.renew.due && data.renew.nextPlans.length > 0 && (
        <div className="pt-4">
          <Row title={`Pick your next ${cycleWord(me?.path)}`} sub="Keep every mock and explanation" href="/me/premium/next" last />
        </div>
      )}
      {err && <div className="pt-4"><LoadError title="Paystack did not open" message={err} onRetry={() => plan && pay(plan.id)} /></div>}
    </>
  );

  const alwaysFree = data.limitsOn && !opening && (
    <section className="pt-7 lg:pt-6">
      <Section title="Always free" />
      <p className="pt-2 text-[18px] leading-relaxed text-ink2 lg:text-[15px]">The daily challenge, {FREE.drillsPerDay} drills a day, the first quiz in each course, leaderboards, streaks and badges.</p>
    </section>
  );

  const payBox = canBuy && plan && (
    <form
      className="flex flex-col gap-3 pt-6 lg:pt-4"
      onSubmit={(e) => {
        e.preventDefault();
        void pay(plan.id);
      }}
    >
      {data.needsEmail && !opening && <Field type="email" required label="Email for your receipt" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />}
      {!opening && <span className="text-center text-[15px] text-ink2 lg:text-[12px]">{PAYSTACK}</span>}
      <Button type="submit" full loading={opening} working="Opening Paystack" disabled={!online}>
        {online ? `Pay ${naira(price)}` : "Paying needs data"}
      </Button>
    </form>
  );

  const perks = !opening && (
    <section className="pt-7 lg:pt-0">
      <Section title="What you get" />
      <div className="pt-1"><Perks /></div>
    </section>
  );

  return (
    <Page width="wide">
      <AccountStyles />
      <div className="flex flex-col lg:grid lg:grid-cols-[minmax(0,1fr)_352px] lg:items-start lg:gap-[42px]">
        <div className="flex min-w-0 flex-col">
          <PageHead title="Premium" />
          <div className="pt-6 lg:pt-5">{hero}</div>
          {extras}
          <div className="lg:hidden">{perks}</div>
          {alwaysFree}
          <div className="max-lg:mt-auto lg:hidden">{payBox}</div>
        </div>
        <aside className={`hidden min-w-0 flex-col lg:flex ${opening ? "" : "rounded-[22px] border-[1.5px] border-line p-5"}`}>
          {perks}
          {payBox}
        </aside>
      </div>

      {/* J12 */}
      <PartnerCode open={codeOpen} onClose={() => setCodeOpen(false)} onDone={() => { setCodeOpen(false); reload(); refresh(); }} />

      {/* J2 changed: the price moved between loading the page and paying. */}
      <Modal open={!!changed} onClose={() => setChanged(null)} label="Price changed">
        <Tile glyph="award" tone="raised" />
        <strong className="font-display text-[34px] leading-[1.08] text-ink lg:text-[28px]">{changed?.label ? `The ${changed.label} has ended` : "The price has changed"}</strong>
        <p className="text-[17px] leading-relaxed text-ink lg:text-[15px]">
          Premium for {data.plan?.label ?? "this cycle"} is now {naira(changed?.priceNaira ?? 0)}. You have not been charged.
        </p>
        <Button full disabled={!data.plan} onClick={() => data.plan && pay(data.plan.id)}>Pay {naira(changed?.priceNaira ?? 0)}</Button>
        <Button full kind="quiet" onClick={() => setChanged(null)}>Not now</Button>
      </Modal>
    </Page>
  );
}

function Card({ tone, children }: { tone: "sky" | "navy" | "raised"; children: ReactNode }) {
  const cls = tone === "sky" ? "bg-sky text-navy" : tone === "navy" ? "iq-podium1" : "bg-raised text-ink";
  return <section className={`flex flex-col rounded-[28px] p-7 lg:rounded-[22px] lg:px-4 lg:py-5 ${cls}`}>{children}</section>;
}

type PublicPartner = { code: string; kind: "centre" | "ambassador"; name: string; area: string | null; live: boolean; paused: boolean };

/** J12: one chance to add a partner code before the first payment. Looks the code up as it's typed. */
function PartnerCode({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: () => void }) {
  const [code, setCode] = useState("");
  const [found, setFound] = useState<PublicPartner | null>(null);
  const [looking, setLooking] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const clean = code.trim().toUpperCase().replace(/[^A-Z0-9-]/g, "");

  useEffect(() => {
    if (clean.length < 3) return;
    let gone = false;
    const t = setTimeout(async () => {
      setLooking(true);
      try {
        const r = await fetch(`/api/public/partner/${encodeURIComponent(clean)}`);
        if (gone) return;
        if (r.ok) setFound(await r.json());
        else setErr("We couldn't find that code. Check it with your centre.");
      } catch {
        if (!gone) setErr("No connection. Check your data and try again.");
      } finally {
        if (!gone) setLooking(false);
      }
    }, 400);
    return () => {
      gone = true;
      clearTimeout(t);
    };
  }, [clean]);

  return (
    <Modal open={open} onClose={onClose} label="Partner code">
      <strong className="font-display text-[34px] leading-[1.08] text-ink lg:text-[28px]">Have a partner code?</strong>
      <p className="text-[17px] leading-relaxed text-ink lg:text-[15px]">Add it before your first payment. You can only do this once.</p>
      <Field label="Partner code" value={code} onChange={(e) => {
          setCode(e.target.value.toUpperCase());
          setFound(null);
          setErr(null);
        }} autoCapitalize="characters" autoComplete="off" checking={looking ? "Looking up this code" : undefined} error={err ?? undefined} />
      {found && (
        <div className="flex items-start gap-3 rounded-[20px] bg-ok-tint px-5 py-4">
          <span className="mt-0.5 text-ok-text"><Icon name="check" size={20} /></span>
          <span className="flex flex-col">
            <strong className="text-[17px] font-bold text-ok-text">{found.name}</strong>
            <span className="text-[15px] text-ink">{found.kind === "ambassador" ? `${found.area ? `${found.area} ` : ""}ambassador` : (found.area ?? "Tutorial centre")}</span>
          </span>
        </div>
      )}
      <Button
        full
        disabled={!found}
        loading={busy}
        working="Adding"
        onClick={async () => {
          setBusy(true);
          setErr(null);
          try {
            await api("/me/partner", { method: "POST", body: { code: clean, source: "code" } });
            onDone();
          } catch (e) {
            setErr((e as ApiError).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        Confirm
      </Button>
      <Button full kind="quiet" onClick={onClose}>I don&apos;t have one</Button>
    </Modal>
  );
}

/** Back from Paystack: J6 while it's on its way, J7 when it's in, J7b when the bank said no. */
function PaymentCheck({ reference, amount, onPaid }: { reference: string; amount: number | null; onPaid: () => void }) {
  const router = useRouter();
  const { me } = useAuth();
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

  const again = () => {
    setState("checking");
    setTick((t) => t + 1);
  };

  if (state === "paid") {
    const until = me?.premium?.until;
    return (
      <Overlay sky>
        <Empty
          glyph="gem"
          tone="white"
          title={<span className="text-navy">Payment received. Premium is on.</span>}
          action={<Button full className="!bg-navy !text-white lg:w-[168px] lg:flex-none" onClick={() => router.replace("/practise")}>Start practising</Button>}
        >
          <span className="text-navy">
            {until ? `Until ${longDate(until)}.` : ""}
            {me?.email ? ` We sent a receipt to ${me.email}.` : ""}
          </span>
        </Empty>
      </Overlay>
    );
  }
  if (state === "failed") {
    return (
      <Overlay>
        <Empty
          glyph="report"
          tone="bad"
          title="The payment did not go through"
          action={<Button full className="lg:w-[168px] lg:flex-none" onClick={() => router.replace("/me/premium")}>Try again</Button>}
          second={<Button kind="quiet" full className="lg:w-auto lg:flex-none" onClick={() => router.replace("/home")}>Not now</Button>}
        >
          Your bank turned it down and no money left your account. Try another card, or pay by transfer.
        </Empty>
      </Overlay>
    );
  }
  return (
    <Overlay>
      <Empty
        glyph="stopwatch"
        title="Don't pay twice"
        action={<Button full className="lg:w-[168px] lg:flex-none" loading={state === "checking"} working="Checking" onClick={again}>Check again</Button>}
        second={<Button kind="quiet" full className="lg:w-auto lg:flex-none" onClick={() => router.replace("/practise")}>Keep practising</Button>}
      >
        {typeof state === "object" ? state.error : "Your bank transfer can take a few minutes to reach us. We are checking, and will tell you when it lands."}
        <span className="mt-5 flex justify-between gap-4 rounded-[20px] bg-raised px-5 py-4 text-left lg:px-3 lg:py-3">
          <span className="flex flex-col"><span className="text-[16px] text-ink2 lg:text-[12px]">Amount</span><strong className="text-[19px] font-bold text-ink lg:text-[15px]">{amount != null ? naira(amount) : "Checking"}</strong></span>
          <span className="flex flex-col text-right"><span className="text-[16px] text-ink2 lg:text-[12px]">Reference</span><strong className="text-[19px] font-bold break-all text-ink lg:text-[15px]">{reference}</strong></span>
        </span>
      </Empty>
    </Overlay>
  );
}

/** Payment results cover the tab bar; the sky one also covers the desktop top bar, as drawn. */
function Overlay({ children, sky }: { children: ReactNode; sky?: boolean }) {
  return (
    <div className={`fixed inset-0 z-40 flex flex-col overflow-y-auto ${sky ? "bg-sky" : "bg-bg"}`} style={{ paddingTop: "env(safe-area-inset-top)", paddingBottom: "env(safe-area-inset-bottom)" }}>
      {!sky && <AppTop />}
      <div className={`mx-auto flex w-full max-w-[480px] flex-1 flex-col px-6 pt-3 pb-5 lg:max-w-[580px] lg:flex-none lg:px-0 ${sky ? "lg:my-auto lg:py-10" : "lg:pt-10"}`}>
        <BackButton close href="/me/premium" />
        {children}
      </div>
    </div>
  );
}
