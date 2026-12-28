"use client";
import { useEffect, useState, type ReactNode } from "react";
import { api, ApiError } from "@/lib/api";
import { cleanCode, type PublicPartner } from "@/lib/referral";
import { Button } from "@/components/ui/button";
import { Choice, Field } from "@/components/ui/form";
import { Avatar, Banner } from "@/components/ui/kit";
import { Icon } from "@/components/ui/icon";
import { AuthShell, BackButton, Heading } from "../shell";
import { GroupLabel, OkBox, StepFrame } from "./ui";
import type { Path } from "./types";

type Nav = { step: number; of: number; onBack?: () => void; onNext: () => void };

const PATHS: { path: Path; glyph: "paper" | "stopwatch" | "award"; title: string; sub: string }[] = [
  { path: "university", glyph: "paper", title: "University exams", sub: "100 to 500 level, your own courses" },
  { path: "jamb", glyph: "stopwatch", title: "JAMB (UTME)", sub: "English and three subjects" },
  { path: "professional", glyph: "award", title: "Professional exams", sub: "ICAN, CIPM and more" },
];

/** B1 What are you preparing for? B2 when a centre's link picked it already. */
export function PathStep({ nav, value, onChange, pickedBy }: { nav: Nav; value: Path | null; onChange: (p: Path) => void; pickedBy?: { name: string; stage?: string | null } | null }) {
  return (
    <StepFrame
      step={nav.step}
      of={nav.of}
      onBack={nav.onBack}
      title="What are you preparing for?"
      sub={pickedBy ? undefined : "You can switch later in Settings."}
      actions={<Button full disabled={!value} onClick={nav.onNext}>Continue</Button>}
    >
      <div className="flex flex-col gap-3">
        {pickedBy && (
          <div className="mb-2">
            <Banner icon="award">
              {pickedBy.name} prepares people for {pickedBy.stage || "these exams"}, so we picked this for you. Change it if that is wrong.
            </Banner>
          </div>
        )}
        {PATHS.map((p) => (
          <Choice key={p.path} glyph={p.glyph} title={p.title} sub={p.sub} chosen={value === p.path} onClick={() => onChange(p.path)} />
        ))}
      </div>
    </StepFrame>
  );
}

function Seen({ ok, children }: { ok: boolean; children: ReactNode }) {
  return (
    <li className="flex min-h-[56px] items-center gap-4 border-b border-line py-3 last:border-0">
      <Icon name={ok ? "check" : "cross"} size={22} weight={2.2} className={ok ? "text-ok-text" : "text-bad-text"} label={ok ? "Shared" : "Not shared"} />
      <span className="text-[18px] font-bold">{children}</span>
    </li>
  );
}

/** B16 Share your progress with your centre? Both answers are offered the same way: it is their choice. */
export function ShareStep({ nav, centre, onAnswer }: { nav: Nav; centre: string; onAnswer: (share: boolean) => void }) {
  return (
    <StepFrame
      step={nav.step}
      of={nav.of}
      onBack={nav.onBack}
      title={`Share your progress with ${centre}?`}
      sub="It helps your tutors see what to cover in class."
      actions={
        <>
          <Button full kind="secondary" onClick={() => onAnswer(true)}>Yes, share with my centre</Button>
          <Button full kind="secondary" onClick={() => onAnswer(false)}>Not now</Button>
        </>
      }
    >
      <GroupLabel>They will see</GroupLabel>
      <ul className="pb-5">
        <Seen ok>Your practice scores</Seen>
        <Seen ok>Your strong and weak topics</Seen>
      </ul>
      <GroupLabel>They never see</GroupLabel>
      <ul className="pb-5">
        <Seen ok={false}>Your email or phone number</Seen>
        <Seen ok={false}>Your password</Seen>
        <Seen ok={false}>What you pay</Seen>
      </ul>
      <p className="text-[15px] text-ink3">You can turn this off any time in Settings.</p>
    </StepFrame>
  );
}

const NAME_RE = /^[\p{L}][\p{L}'\-. ]*$/u;

/** B17 Your name, B18 when the server refuses it. Submitting it finishes setup. */
export function NameStep({
  nav,
  first,
  last,
  setFirst,
  setLast,
  busy,
  error,
  nameError,
  onFinish,
}: {
  nav: Nav;
  first: string;
  last: string;
  setFirst: (s: string) => void;
  setLast: (s: string) => void;
  busy: boolean;
  /** Anything that isn't about the name (connection, server). */
  error: string | null;
  /** The server's reason for refusing the name. */
  nameError: string | null;
  onFinish: () => void;
}) {
  const f = first.trim();
  const l = last.trim();
  const badFirst = f.length > 0 && !NAME_RE.test(f) ? "Use letters only, as on your ID" : null;
  const badLast = l.length > 0 && !NAME_RE.test(l) ? "Use letters only, as on your ID" : null;
  const ok = f.length >= 2 && l.length >= 2 && !badFirst && !badLast && !nameError;
  const full = `${f} ${l}`.trim() || "Your name";

  return (
    <form onSubmit={(e) => { e.preventDefault(); if (ok) onFinish(); }}>
      <StepFrame
        step={nav.step}
        of={nav.of}
        onBack={nav.onBack}
        title="Your name"
        sub="Use your real name. Your coursemates will see it on the leaderboard."
        actions={<Button full type="submit" disabled={!ok} loading={busy} working="Finishing">Finish setup</Button>}
      >
        <div className="flex flex-col gap-5">
          <Field label="First name" autoComplete="given-name" value={first} onChange={(e) => setFirst(e.target.value)} error={nameError ?? badFirst} maxLength={40} />
          <Field label="Surname" autoComplete="family-name" value={last} onChange={(e) => setLast(e.target.value)} error={badLast} maxLength={40} />
          {!nameError && (
            <div>
              <GroupLabel>How it will look</GroupLabel>
              <div className="flex items-center gap-4 rounded-[16px] bg-raised px-4 py-3.5" aria-label={`On a leaderboard: ${full}`}>
                <span className="w-6 text-[17px] font-bold tabular-nums">14</span>
                <Avatar name={full} size={42} me />
                <strong className="min-w-0 flex-1 truncate text-[18px] font-bold">{full}</strong>
                <span className="text-[17px] font-bold tabular-nums">82</span>
              </div>
            </div>
          )}
          {error && <Banner tone="bad" icon="offline" title="That didn't go through">{error}</Banner>}
        </div>
      </StepFrame>
    </form>
  );
}

/** B19 Did someone tell you about IntelQA? B20 when the code is found. Shown after setup, only to students with no partner. */
export function PartnerCodeStep({ onDone, onBack }: { onDone: () => void; onBack?: () => void }) {
  const [raw, setRaw] = useState("");
  const [found, setFound] = useState<PublicPartner | null>(null);
  const [missing, setMissing] = useState(false);
  const [looking, setLooking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const code = cleanCode(raw);

  useEffect(() => {
    if (code.length < 3) return;
    let off = false;
    const t = setTimeout(() => {
      setLooking(true);
      api<PublicPartner>(`/public/partner/${encodeURIComponent(code)}`)
        .then((p) => {
          if (off) return;
          if (p.live && !p.paused) setFound(p);
          else setMissing(true);
        })
        .catch((e: ApiError) => {
          if (off) return;
          if (e.status === 404) setMissing(true);
          else setError(e.message);
        })
        .finally(() => !off && setLooking(false));
    }, 450);
    return () => {
      off = true;
      clearTimeout(t);
    };
  }, [code]);

  async function confirm() {
    if (!found) return;
    setBusy(true);
    setError(null);
    try {
      await api("/me/partner", { method: "POST", body: { code: found.code, source: "code" } });
      onDone();
    } catch (e) {
      setError((e as ApiError).message);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={(e) => { e.preventDefault(); confirm(); }}>
      <AuthShell
        top={
          <>
            {onBack ? <BackButton onClick={onBack} /> : <span />}
            <button type="button" onClick={onDone} className="-mr-2 flex h-11 items-center rounded-lg px-2 text-[17px] font-bold text-ink hover:bg-raised focus-visible:ring-2 focus-visible:ring-ink">
              Skip
            </button>
          </>
        }
        actions={
          <>
            <Button full type="submit" disabled={!found} loading={busy} working="Saving">Confirm</Button>
            <Button full kind="quiet" onClick={onDone}>I don&apos;t have one</Button>
          </>
        }
      >
        <Heading title="Did someone tell you about IntelQA?" sub="Type their code and they get the credit. It costs you nothing." />
        <div className="flex flex-col gap-5">
          <Field
            label="Partner code"
            placeholder="For example FINEPOINT"
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
            value={raw}
            onChange={(e) => {
              setRaw(e.target.value.toUpperCase());
              setFound(null);
              setMissing(false);
              setError(null);
            }}
            checking={looking ? "Looking up this code" : undefined}
            error={missing ? "No partner uses this code. Check the spelling." : undefined}
          />
          {found && (
            <OkBox title={found.name}>{found.area ?? (found.kind === "centre" ? "Tutorial centre" : "IntelQA ambassador")}</OkBox>
          )}
          {error && <Banner tone="bad" icon="report">{error}</Banner>}
        </div>
      </AuthShell>
    </form>
  );
}
