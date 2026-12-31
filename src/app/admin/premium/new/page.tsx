"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/api";
import { Gate } from "@/components/gate";
import { Field, Header, Option, Page, Select, errText, inputCls } from "@/components/admin/kit";
import { kindOf, useBodies, useCatalogue } from "@/components/admin/catalogue-bits";
import { PATHS, type PlanPath } from "@/components/admin/premium-bits";
import { Banner } from "@/components/ui/kit";
import { Button } from "@/components/ui/button";

export default function NewPlanPage() {
  return (
    <Gate need="super">
      <NewPlan />
    </Gate>
  );
}

/** K39: one plan per path (per body for professional exams). */
function NewPlan() {
  const router = useRouter();
  const { data: bodies, error: bodiesErr, reload: reloadBodies } = useBodies();
  const { data: cat } = useCatalogue();
  const [path, setPath] = useState<PlanPath>("university");
  const [bodyPick, setBody] = useState("");
  const [dietPick, setDiet] = useState("");
  const [name, setName] = useState("");
  const [price, setPrice] = useState("5000");
  const [endsPick, setEnds] = useState("");
  const [startsOn, setStarts] = useState("");
  const [uni, setUni] = useState("");
  const [busy, setBusy] = useState<"sale" | "draft" | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const liveBodies = bodies?.bodies.filter((b) => b.status === "live") ?? [];
  const body = liveBodies.find((b) => b.id === bodyPick) ?? liveBodies[0];
  const diet = body?.diets.find((d) => d.id === dietPick) ?? body?.diets[0];
  const jamb = cat?.institutions.find((i) => kindOf(i) === "jamb");
  const unis = (cat?.institutions ?? []).filter((i) => kindOf(i) === "university").sort((a, b) => a.name.localeCompare(b.name));
  // A professional plan's last day defaults to its diet's last day.
  const endsOn = endsPick || (path === "professional" ? (diet?.endsOn ?? "").slice(0, 10) : "");
  const label = path === "professional" ? (body && diet ? `${body.shortCode}, ${diet.name.replace(/ diet$/i, "")}` : "") : name.trim();
  const priceN = Number(price.replace(/[^\d]/g, ""));
  const priceBad = !!price && (priceN < 100 || priceN > 50000);
  const datesBad = !!startsOn && !!endsOn && startsOn >= endsOn;
  const ready = label.length >= 3 && !!endsOn && !datesBad && !priceBad && !!priceN && (path !== "professional" || !!body);

  async function save(sale: boolean) {
    setBusy(sale ? "sale" : "draft");
    setErr(null);
    try {
      const institutionId = path === "professional" ? body?.id : path === "jamb" ? jamb?.id : uni || undefined;
      const r = await api<{ id: string }>("/admin/premium/plans", {
        method: "POST",
        body: { name: label, label, path, institutionId, dietId: path === "professional" ? diet?.id : undefined, priceNaira: priceN, startsOn: startsOn || undefined, endsOn },
      });
      if (sale) await api(`/admin/premium/plans/${r.id}`, { method: "PATCH", body: { onSale: true } });
      router.push("/admin/premium");
    } catch (e) {
      setErr(errText(e));
      setBusy(null);
    }
  }

  return (
    <>
      <Header back={{ href: "/admin/premium", label: "Premium" }} title="Add a plan" />
      <Page>
        <form className="flex max-w-[760px] flex-col gap-5" onSubmit={(e) => { e.preventDefault(); if (ready) save(true); }}>
          <div className="flex flex-col gap-2">
            <span className="text-[14px] font-bold">Path</span>
            <div className="grid gap-2.5 sm:grid-cols-3">
              {(Object.keys(PATHS) as PlanPath[]).map((p) => (
                <Option key={p} title={PATHS[p].label} sub={PATHS[p].per} chosen={path === p} onClick={() => { setPath(p); setEnds(""); }} />
              ))}
            </div>
          </div>

          {path === "professional" ? (
            bodiesErr && !bodies ? (
              <Banner tone="bad" icon="report" action={<Button kind="secondary" size="sm" onClick={reloadBodies}>Try again</Button>}>The exam bodies did not load.</Banner>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Exam body">
                  <Select value={body?.id ?? ""} onChange={(e) => { setBody(e.target.value); setDiet(""); setEnds(""); }} disabled={!liveBodies.length}>
                    {!liveBodies.length && <option value="">No live exam bodies yet</option>}
                    {liveBodies.map((b) => <option key={b.id} value={b.id}>{b.shortCode}</option>)}
                  </Select>
                </Field>
                <Field label="Diet" hint={body && !body.diets.length ? "Add a diet in Catalogue first." : undefined}>
                  <Select value={diet?.id ?? ""} onChange={(e) => { setDiet(e.target.value); setEnds(""); }} disabled={!body?.diets.length}>
                    {body?.diets.map((d) => <option key={d.id} value={d.id}>{d.name.replace(/ diet$/i, "")}</option>)}
                  </Select>
                </Field>
              </div>
            )
          ) : (
            <>
            {path === "university" && (
              <Field label="University" hint="Each university can have its own plan and dates. Students at a university without one get the All universities plan.">
                <Select value={uni} onChange={(e) => setUni(e.target.value)}>
                  <option value="">All universities</option>
                  {unis.map((u) => <option key={u.id} value={u.id}>{u.name} ({u.shortCode}){u.status === "live" ? "" : ", draft"}</option>)}
                </Select>
              </Field>
            )}
            <Field label="Name students see" hint={path === "jamb" ? "For example, UTME 2027" : "For example, First semester 2026/2027"}>
              <input value={name} maxLength={80} onChange={(e) => setName(e.target.value)} className={inputCls} />
            </Field>
            </>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Price" hint="₦100 to ₦50,000" error={priceBad ? "Use a price from ₦100 to ₦50,000." : null}>
              <span className="relative flex items-center">
                <span className="pointer-events-none absolute left-4 text-[16px] text-ink">₦</span>
                <input inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value.replace(/[^\d]/g, ""))} aria-invalid={priceBad || undefined} className={`${inputCls} pl-8`} />
              </span>
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="First day" hint="When the semester starts. Optional" error={datesBad ? "The first day has to come before the last day." : null}>
              <input type="date" value={startsOn} onChange={(e) => setStarts(e.target.value)} className={inputCls} />
            </Field>
            <Field label="Last day" hint="You can move it later, not earlier, once people pay">
              <input type="date" value={endsOn} onChange={(e) => setEnds(e.target.value)} className={inputCls} />
            </Field>
          </div>

          <Banner icon="report">One plan is on sale at a time for each university, for all other universities, for JAMB, and for each professional body.</Banner>
          {err && <span className="text-[14px] font-semibold text-bad-text" role="alert">{err}</span>}
          <div className="flex flex-wrap gap-2.5">
            <Button type="submit" size="md" className="h-12" loading={busy === "sale"} working="Saving" disabled={!ready || !!busy}>Put on sale</Button>
            <Button kind="secondary" size="md" className="h-12" loading={busy === "draft"} working="Saving" disabled={!ready || !!busy} onClick={() => save(false)}>Save as draft</Button>
          </div>
        </form>
      </Page>
    </>
  );
}
