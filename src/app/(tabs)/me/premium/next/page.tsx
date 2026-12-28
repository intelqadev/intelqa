"use client";
import { useState } from "react";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useApi } from "@/lib/use-api";
import { useOnline } from "@/lib/use-online";
import { longDate, naira } from "@/lib/premium";
import { Skeleton } from "@/components/ui/kit";
import { Field } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { cycleWord } from "@/components/premium";
import { Empty, LoadError, Page, PageHead } from "@/components/account/ui";
import { readPremium, type MeX } from "@/components/account/types";

/** J11b: Premium is ending; pick which cycle (diet, session or year) to pay for next. */
export default function NextCycle() {
  const { me: raw } = useAuth();
  const me = raw as MeX | null;
  const online = useOnline();
  const { data: rawData, error, reload } = useApi<Parameters<typeof readPremium>[0]>("/premium");
  const data = rawData ? readPremium(rawData) : null;
  const plans = data?.renew.nextPlans.length ? data.renew.nextPlans : data?.plan ? [data.plan] : [];
  const [picked, setPicked] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [opening, setOpening] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const cycle = cycleWord(me?.path);
  const choice = plans.find((p) => p.id === picked) ?? plans[0] ?? null;

  async function pay() {
    if (!choice) return;
    setOpening(true);
    setErr(null);
    try {
      const r = await api<{ url: string }>("/premium/checkout", { method: "POST", body: { planId: choice.id, email: email.trim() || undefined } });
      window.location.assign(r.url);
    } catch (e) {
      setOpening(false);
      setErr((e as ApiError).message);
    }
  }

  return (
    <Page width="narrow">
      <PageHead title={me?.path === "professional" ? "Which diet is next?" : `Which ${cycle} is next?`} sub="Pay once for the one you are writing." backHref="/me/premium" />
      {!data ? (
        error ? (
          <div className="pt-6"><LoadError title="Plans did not load" message={error.message} onRetry={reload} /></div>
        ) : (
          <div className="flex flex-col gap-3 pt-6">
            <Skeleton className="h-[92px] rounded-[22px]" />
            <Skeleton className="h-[92px] rounded-[22px]" />
          </div>
        )
      ) : plans.length === 0 ? (
        <Empty glyph="calendar" tone="raised" title="Not on sale right now">
          Premium for the next {cycle} opens soon. Your free practice carries on.
        </Empty>
      ) : (
        <form
          className="flex flex-1 flex-col"
          onSubmit={(e) => {
            e.preventDefault();
            void pay();
          }}
        >
          <div role="radiogroup" aria-label={`Next ${cycle}`} className="flex flex-col gap-3 pt-6">
            {plans.map((p) => {
              const on = p.id === choice?.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setPicked(p.id)}
                  className={`flex min-h-[44px] items-center gap-4 rounded-[22px] border-[1.5px] px-5 py-4 text-left transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink ${on ? "border-sky bg-sky text-navy" : "border-line bg-surface text-ink"}`}
                >
                  <span className="flex flex-1 flex-col">
                    <strong className="text-[19px] font-bold lg:text-[16px]">{p.label}</strong>
                    <span className="text-[15px] lg:text-[13px]">{p.description ?? `Until ${longDate(p.endsOn)}`}</span>
                  </span>
                  <strong className="text-[19px] font-bold lg:text-[16px]">{naira(p.priceNaira)}</strong>
                  <span className={`flex h-6 w-6 flex-none items-center justify-center rounded-full border-2 ${on ? "border-navy bg-navy text-white" : "border-line"}`} aria-hidden>
                    {on && <Icon name="check" size={14} />}
                  </span>
                </button>
              );
            })}
          </div>
          {opening && <p className="pt-5 text-[17px] leading-snug text-ink lg:text-[15px]">We are taking you to Paystack to pay. Come back to this page when you finish.</p>}
          {err && <div className="pt-4"><LoadError title="Paystack did not open" message={err} onRetry={pay} /></div>}
          <div className="flex flex-col gap-3 pt-8 max-lg:mt-auto">
            {data.needsEmail && !opening && <Field type="email" required label="Email for your receipt" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />}
            {!opening && <span className="text-center text-[15px] text-ink2 lg:text-[12px]">Card, bank transfer or USSD, through Paystack</span>}
            <Button type="submit" full loading={opening} working="Opening Paystack" disabled={!online || !choice}>
              {online ? `Pay ${naira(choice?.priceNaira ?? 0)}` : "Paying needs data"}
            </Button>
          </div>
        </form>
      )}
    </Page>
  );
}
