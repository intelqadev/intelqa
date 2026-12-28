"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { appUrl } from "@/lib/hosts";
import { ErrorLine, Facts, Field, Header, Option, Page, Panel, Select, errText, inputCls, naira } from "@/components/admin/kit";
import { bare } from "@/components/admin/partner-bits";
import { Gate } from "@/components/gate";
import { Switch } from "@/components/ui/form";
import { Button } from "@/components/ui/button";

type Plans = { plans: { path?: string | null; priceNaira: number; onSale: boolean }[] };

const tidy = (s: string) => s.toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 24);
const today = () => new Date().toISOString().slice(0, 10);

export default function NewDiscountPage() {
  return (
    <Gate need="super">
      <NewDiscount />
    </Gate>
  );
}

/** K36: a discount link, with what a student sees and where the money goes. */
function NewDiscount() {
  const router = useRouter();
  const { data: prem } = useApi<Plans>("/admin/premium");
  const [code, setCode] = useState("");
  const [path, setPath] = useState<"" | "university" | "jamb" | "professional">("");
  const [mode, setMode] = useState<"percent" | "naira">("percent");
  const [amount, setAmount] = useState("");
  const [starts, setStarts] = useState(today());
  const [ends, setEnds] = useState("");
  const [max, setMax] = useState("");
  const [firstOnly, setFirstOnly] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  // The price a student would see: the plan on sale for this path, or ₦5,000 when there's none yet.
  const plan = prem?.plans.find((p) => p.onSale && (!path || (p.path ?? "university") === path));
  const price = plan?.priceNaira ?? 5000;
  const n = Number(amount) || 0;
  const off = mode === "percent" ? Math.round((price * Math.min(n, 100)) / 100) : Math.min(n, price);
  const after = price - off;
  const partnerCut = 500;

  const amountError = mode === "percent" && n > 90 ? "Keep it at 90% or less." : mode === "naira" && n >= price ? `It must be less than ${naira(price)}.` : after < partnerCut && n ? `The price can't go below the partner's ${naira(partnerCut)}.` : null;
  const dateError = ends && ends < starts ? "The end date is before the start." : null;
  const ready = code.length >= 3 && n > 0 && !amountError && !!ends && !dateError;

  async function create() {
    setBusy(true);
    setErr(null);
    try {
      await api("/admin/discounts", {
        method: "POST",
        body: {
          code,
          label: code,
          percentOff: mode === "percent" ? n : null,
          nairaOff: mode === "naira" ? n : null,
          path: path || null,
          startsAt: new Date(`${starts}T00:00:00`).toISOString(),
          endsAt: new Date(`${ends}T23:59:59`).toISOString(),
          maxUses: Number(max) || null,
          firstPaymentOnly: firstOnly,
        },
      });
      router.push("/admin/discounts");
    } catch (e) {
      setErr(errText(e));
      setBusy(false);
    }
  }

  return (
    <>
      <Header back={{ href: "/admin/discounts", label: "Discounts" }} title="New discount" />
      <Page>
        <div className="grid items-start gap-6 lg:grid-cols-[1.5fr_1fr]">
          <form className="grid grid-cols-1 gap-x-3 gap-y-5 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); if (ready) create(); }}>
            <Field label="Code" hint={bare(appUrl(`/d/${code || "CODE"}`))}>
              <input value={code} onChange={(e) => setCode(tidy(e.target.value))} className={`${inputCls} uppercase`} autoComplete="off" spellCheck={false} />
            </Field>
            <Field label="For">
              <Select value={path} onChange={(e) => setPath(e.target.value as typeof path)}>
                <option value="">Everyone</option>
                <option value="university">University</option>
                <option value="jamb">JAMB</option>
                <option value="professional">Professional</option>
              </Select>
            </Field>
            <fieldset className="flex flex-col gap-2 sm:col-span-2">
              <legend className="mb-2 text-[14px] font-bold">Offer</legend>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Option title="A percentage" sub={mode === "percent" && n ? `${n}%` : undefined} chosen={mode === "percent"} onClick={() => { setMode("percent"); setAmount(""); }} />
                <Option title="A naira amount" sub={mode === "naira" && n ? naira(n) : undefined} chosen={mode === "naira"} onClick={() => { setMode("naira"); setAmount(""); }} />
              </div>
            </fieldset>
            <Field label={mode === "percent" ? "Percent off" : "Naira off"} error={amountError} className="sm:col-span-2">
              <input value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d]/g, "").slice(0, mode === "percent" ? 2 : 5))} inputMode="numeric" placeholder={mode === "percent" ? "20" : "500"} className={inputCls} />
            </Field>
            <Field label="Starts">
              <input type="date" value={starts} onChange={(e) => setStarts(e.target.value)} className={inputCls} />
            </Field>
            <Field label="Ends" error={dateError}>
              <input type="date" value={ends} min={starts} onChange={(e) => setEnds(e.target.value)} className={inputCls} />
            </Field>
            <Field label="How many times it can be used" hint="Leave empty for no limit." className="sm:col-span-2">
              <input value={max} onChange={(e) => setMax(e.target.value.replace(/[^\d]/g, "").slice(0, 6))} inputMode="numeric" className={inputCls} />
            </Field>
            <div className="sm:col-span-2">
              <Switch on={firstOnly} onChange={setFirstOnly} label="First payment only" sub="Not for renewals" />
            </div>
            {err && <div className="sm:col-span-2"><ErrorLine>{err}</ErrorLine></div>}
            <div className="sm:col-span-2">
              <Button type="submit" size="md" className="h-12" disabled={!ready} loading={busy} working="Creating">Create discount</Button>
            </div>
          </form>

          <div className="flex flex-col gap-5">
            <Panel title="What a student sees">
              <div className="flex flex-col items-start gap-2">
                {off > 0 && <span className="rounded-[8px] bg-chip px-2 py-1 text-[13px] font-bold text-on-chip">{mode === "percent" ? `${n}% off` : `${naira(n)} off`}</span>}
                <strong className="font-display text-[40px] leading-none font-extrabold tabular">{naira(after)}</strong>
                {off > 0 && <span className="text-[14px] text-ink2">Was {naira(price)}</span>}
              </div>
            </Panel>
            <Panel title="Where it goes">
              <Facts rows={[["Partner", naira(partnerCut)], ["IntelQA, before the Paystack fee", naira(Math.max(0, after - partnerCut))]]} />
              <p className="text-[13px] text-ink2">When the student came through a partner. Without one, IntelQA keeps {naira(after)}.</p>
            </Panel>
          </div>
        </div>
      </Page>
    </>
  );
}
