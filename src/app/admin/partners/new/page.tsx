"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { appUrl } from "@/lib/hosts";
import { ErrorLine, Field, Header, Option, Page, Select, errText, inputCls } from "@/components/admin/kit";
import { SetupLinkDialog, bare } from "@/components/admin/partner-bits";
import { Gate } from "@/components/gate";
import { Button } from "@/components/ui/button";
import { Pill } from "@/components/ui/kit";
import { Spinner } from "@/components/ui/icon";

type Inst = { id: string; name: string; shortCode: string; kind?: "university" | "jamb" | "professional"; status?: string };
type Check = { code: string; state: "checking" | "free" | "taken" | "bad"; message?: string };

const kindOf = (i: Inst) => i.kind ?? (i.shortCode === "JAMB" ? "jamb" : /^(ICAN|CIPM|CIBN|ANAN|CITN)$/.test(i.shortCode) ? "professional" : "university");
/** Codes are upper case, A–Z, 0–9 and "-". */
const tidy = (s: string) => s.toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 24);

export default function AddPartnerPage() {
  return (
    <Gate need="super">
      <AddPartner />
    </Gate>
  );
}

/** K32: a centre or an ambassador, their code (checked as you type) and who sets it up. Then K33. */
function AddPartner() {
  const router = useRouter();
  const { data: cat } = useApi<{ institutions: Inst[] }>("/admin/catalogue");
  const [kind, setKind] = useState<"centre" | "ambassador">("centre");
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [codeTouched, setCodeTouched] = useState(false);
  const [bodies, setBodies] = useState<string[]>([]);
  const [school, setSchool] = useState("");
  const [commission, setCommission] = useState("500");
  const [contact, setContact] = useState("");
  const [email, setEmail] = useState("");
  const [check, setCheck] = useState<Check | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [made, setMade] = useState<{ id: string; link: string; emailed: boolean } | null>(null);

  // Suggest a code from the name until the admin types their own.
  const suggested = tidy(name.trim().split(/\s+/)[0] ?? "");
  const finalCode = codeTouched ? code : suggested;

  // Live check: is this code free? A short pause first so it doesn't fire on every key.
  useEffect(() => {
    if (finalCode.length < 3) return;
    let off = false;
    const t = setTimeout(async () => {
      setCheck({ code: finalCode, state: "checking" });
      try {
        const r = await api<{ free: boolean; suggestion?: string; takenBy?: string }>(`/admin/partners/check-code/${encodeURIComponent(finalCode)}`);
        if (off) return;
        setCheck(
          r.free
            ? { code: finalCode, state: "free" }
            : { code: finalCode, state: "taken", message: `${r.takenBy ? `${r.takenBy} already uses this.` : "That code is taken."}${r.suggestion ? ` Try ${r.suggestion}.` : ""}` },
        );
      } catch (e) {
        if (!off) setCheck({ code: finalCode, state: "bad", message: e instanceof ApiError && e.status === 422 ? e.message : undefined });
      }
    }, 350);
    return () => {
      off = true;
      clearTimeout(t);
    };
  }, [finalCode]);

  const insts = cat?.institutions ?? [];
  const bodyOptions = insts.filter((i) => kindOf(i) !== "university");
  const schools = insts.filter((i) => kindOf(i) === "university");
  const status = check?.code === finalCode ? check : null;
  const codeError = finalCode && finalCode.length < 3 ? "Use at least 3 letters or numbers." : status?.state === "taken" || (status?.state === "bad" && status.message) ? status.message : null;
  const commissionN = Number(commission.replace(/[^\d]/g, ""));
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const ready = name.trim().length >= 2 && status?.state === "free" && contact.trim().length >= 2 && emailOk && commissionN > 0 && (kind === "ambassador" ? !!school : bodies.length > 0);

  async function create() {
    setBusy(true);
    setErr(null);
    try {
      const chosen = bodyOptions.filter((b) => bodies.includes(b.id));
      const r = await api<{ partner: { id: string }; setupLink: string; emailed?: boolean }>("/admin/partners", {
        method: "POST",
        body: {
          kind,
          name: name.trim(),
          code: finalCode,
          stages: kind === "centre" ? chosen.map((b) => b.shortCode) : undefined,
          institutionId: kind === "centre" ? chosen[0]?.id : school,
          commissionNaira: commissionN,
          contactName: contact.trim(),
          contactEmail: email.trim(),
        },
      });
      setMade({ id: r.partner.id, link: r.setupLink, emailed: !!r.emailed });
    } catch (e) {
      setErr(errText(e));
    } finally {
      setBusy(false);
    }
  }

  const host = bare(appUrl(`/r/${finalCode || "CODE"}`));
  return (
    <>
      <Header back={{ href: "/admin/partners", label: "Partners" }} title="Add a partner" />
      <Page>
        <form className="grid max-w-[640px] grid-cols-1 gap-x-3 gap-y-5 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); if (ready) create(); }}>
          <fieldset className="flex flex-col gap-2 sm:col-span-2">
            <legend className="mb-2 text-[14px] font-bold">Type</legend>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Option title="Tutorial centre" sub="Sees scores, with consent" chosen={kind === "centre"} onClick={() => setKind("centre")} />
              <Option title="Ambassador" sub="Sees first names only" chosen={kind === "ambassador"} onClick={() => setKind("ambassador")} />
            </div>
          </fieldset>

          <Field label={kind === "centre" ? "Centre name" : "Ambassador's name"}>
            <input value={name} onChange={(e) => setName(e.target.value)} className={inputCls} autoComplete="off" />
          </Field>
          <Field
            label="Code"
            error={codeError}
            hint={
              status?.state === "checking" ? (
                <span className="flex items-center gap-2"><Spinner size={14} /> Checking {host}</span>
              ) : status?.state === "free" ? (
                <span className="font-semibold text-ok-text">{host} is free</span>
              ) : status?.state === "bad" ? (
                "We couldn't check this code. It will be checked again when you save."
              ) : (
                "Capital letters, numbers and dashes."
              )
            }
          >
            <input
              value={finalCode}
              onChange={(e) => { setCodeTouched(true); setCode(tidy(e.target.value)); }}
              aria-invalid={codeError ? true : undefined}
              className={`${inputCls} uppercase`}
              autoComplete="off"
              spellCheck={false}
            />
          </Field>

          {kind === "centre" ? (
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-2 text-[14px] font-bold">Exam bodies</legend>
              <div className="flex flex-wrap gap-2">
                {bodyOptions.length ? (
                  bodyOptions.map((b) => (
                    <Pill key={b.id} on={bodies.includes(b.id)} onClick={() => setBodies((xs) => (xs.includes(b.id) ? xs.filter((x) => x !== b.id) : [...xs, b.id]))}>
                      {b.shortCode}
                    </Pill>
                  ))
                ) : (
                  <span className="text-[14px] text-ink3">{cat ? "Add an exam body in Catalogue first." : "Loading…"}</span>
                )}
              </div>
            </fieldset>
          ) : (
            <Field label="School">
              <Select value={school} onChange={(e) => setSchool(e.target.value)}>
                <option value="">Choose a school</option>
                {schools.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </Select>
            </Field>
          )}
          <Field label="Commission per payment">
            <input value={commission ? `₦${Number(commission.replace(/[^\d]/g, "") || 0).toLocaleString()}` : ""} onChange={(e) => setCommission(e.target.value.replace(/[^\d]/g, "").slice(0, 6))} inputMode="numeric" className={inputCls} />
          </Field>
          <Field label="Contact person">
            <input value={contact} onChange={(e) => setContact(e.target.value)} className={inputCls} autoComplete="off" />
          </Field>
          <Field label="Email" error={email && !emailOk ? "Check this email." : null}>
            <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" className={inputCls} autoComplete="off" />
          </Field>

          {err && <div className="sm:col-span-2"><ErrorLine>{err}</ErrorLine></div>}
          <div className="sm:col-span-2">
            <Button type="submit" size="md" className="h-12" disabled={!ready} loading={busy} working="Creating">Create and email invite</Button>
          </div>
        </form>
      </Page>

      {made && (
        <SetupLinkDialog
          open
          onClose={() => router.push(`/admin/partners/view?id=${made.id}`)}
          link={made.link}
          firstName={contact.trim().split(/\s+/)[0]}
          email={email.trim()}
          partnerName={name.trim()}
          emailed={made.emailed}
        />
      )}
    </>
  );
}
