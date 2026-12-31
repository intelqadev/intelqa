"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { authMessage, useAuth, type Contact } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/supabase";
import { Button } from "@/components/ui/button";
import { CodeBoxes, Field, OTP_LENGTH } from "@/components/ui/form";
import { Banner } from "@/components/ui/kit";
import { Icon } from "@/components/ui/icon";
import { AuthShell, BackButton, Heading } from "@/components/onboarding/shell";

type Step = "contact" | "phone" | "password" | "code";

const RESEND_SEC = 60;
/** Supabase email codes last an hour; past that a "wrong code" is really an expired one. */
const CODE_LIFE_MS = 60 * 60 * 1000;
/** Wrong passwords allowed on this phone before we suggest a code instead (A6 locked). */
const MAX_TRIES = 5;
const LOCK_MS = 15 * 60 * 1000;
const LAST_EMAIL = "iq-last-email";
const LOCK_KEY = "iq-signin-lock";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

type Lock = { email: string; tries: number; until: number | null };

function readLock(email: string): Lock {
  try {
    const l = JSON.parse(localStorage.getItem(LOCK_KEY) ?? "null") as Lock | null;
    if (l && l.email === email) {
      if (l.until && l.until < Date.now()) return { email, tries: 0, until: null };
      return l;
    }
  } catch {}
  return { email, tries: 0, until: null };
}

function writeLock(l: Lock | null) {
  try {
    if (l) localStorage.setItem(LOCK_KEY, JSON.stringify(l));
    else localStorage.removeItem(LOCK_KEY);
  } catch {}
}

/** The email last used to sign in on this phone, so "Session ended" (A12) can go straight to the password. */
export function lastEmail(): string | null {
  try {
    return localStorage.getItem(LAST_EMAIL);
  } catch {
    return null;
  }
}

function mmss(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** Ticks once a second while `on`, so countdowns redraw. */
function useNow(on: boolean) {
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (!on) return;
    const tick = () => setNow(Date.now());
    const initialTick = setTimeout(tick, 0);
    const interval = setInterval(tick, 1000);
    return () => {
      clearTimeout(initialTick);
      clearInterval(interval);
    };
  }, [on]);
  return now;
}

/**
 * Sign-in for students (A5–A9, A12), one flow for new and returning accounts:
 *  1. Email. (A7 phone sign-in is shown but texts aren't switched on yet.)
 *  2. Accounts with a password type it. "Forgot password?" emails a code.
 *     New accounts get an 8-digit code (or tap the link in the same email).
 *  3. After a code, PasswordGate asks for a password (A10/A11), then the app opens.
 * The Supabase calls all live in useAuth; this file only draws the steps.
 */
export function AuthForm({
  intro,
  onBack,
  banner,
  resume,
}: {
  /** Kept for older callers; the headline style now comes from the shell. */
  titleClass?: string;
  intro?: string;
  /** Back arrow on the first step (e.g. to Welcome). */
  onBack?: () => void;
  /** Shown above the headline, e.g. the "Sign in again" message (A12). */
  banner?: ReactNode;
  /** Start from the last email used on this phone and go straight to its next step. */
  resume?: boolean;
}) {
  const { lookup, sendCode, verifyCode, signInWithPassword } = useAuth();
  const [raw, setRaw] = useState("");
  const [step, setStep] = useState<Step>("contact");
  const [reset, setReset] = useState(false);
  const [password, setPw] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [codeState, setCodeState] = useState<"ok" | "wrong" | "expired">("ok");
  const [sentAt, setSentAt] = useState(0);
  const [lock, setLock] = useState<Lock | null>(null);
  const pwRef = useRef<HTMLInputElement>(null);
  const resumed = useRef(false);

  const email = raw.trim().toLowerCase();
  const valid = EMAIL_RE.test(email);
  const contact: Contact = { email };
  const configured = isSupabaseConfigured();
  const now = useNow((step === "code" && sentAt > 0) || (step === "password" && !!lock?.until));
  const locked = step === "password" && !!lock?.until && lock.until > now;
  const resendIn = Math.min(RESEND_SEC * 1000, Math.max(0, RESEND_SEC * 1000 - (now - sentAt)));

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(authMessage((e as Error).message));
    } finally {
      setBusy(false);
    }
  }

  const goCode = async (isReset: boolean) => {
    await sendCode(contact, { reset: isReset });
    setReset(isReset);
    setCode("");
    setCodeState("ok");
    setSentAt(Date.now());
    setStep("code");
  };

  const next = () => {
    if (!valid) {
      setEmailError(email.includes("@") ? "Finish the address, for example name@gmail.com" : "Type your email address, for example name@gmail.com");
      return;
    }
    run(async () => {
      const method = await lookup(contact);
      try {
        localStorage.setItem(LAST_EMAIL, email);
      } catch {}
      if (method === "password") {
        setLock(readLock(email));
        setStep("password");
        setTimeout(() => pwRef.current?.focus(), 50);
      } else await goCode(false);
    });
  };

  // A12: the session ran out, so pick up where this phone left off.
  useEffect(() => {
    if (!resume || resumed.current) return;
    resumed.current = true;
    const last = lastEmail();
    if (!last) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-off prefill from localStorage
    setRaw(last);
    setBusy(true);
    lookup({ email: last })
      .then((m) => {
        if (m === "password") {
          setLock(readLock(last));
          setStep("password");
        }
      })
      .catch(() => {})
      .finally(() => setBusy(false));
  }, [resume, lookup]);

  const signIn = () =>
    run(async () => {
      try {
        await signInWithPassword(contact, password);
        writeLock(null);
      } catch (e) {
        const msg = (e as Error).message;
        if (/too many/i.test(msg)) {
          const l = { email, tries: MAX_TRIES, until: Date.now() + LOCK_MS };
          writeLock(l);
          setLock(l);
          return;
        }
        if (/password isn't right/i.test(msg)) {
          const tries = (lock?.tries ?? 0) + 1;
          const l: Lock = { email, tries, until: tries >= MAX_TRIES ? Date.now() + LOCK_MS : null };
          writeLock(l);
          setLock(l);
          if (l.until) return;
          const left = MAX_TRIES - tries;
          throw new Error(left <= 3 ? `That password is not right. ${left} ${left === 1 ? "try" : "tries"} left.` : "That password is not right. Try again.");
        }
        throw e;
      }
    });

  const verify = () =>
    run(async () => {
      try {
        await verifyCode(contact, code, { reset });
      } catch (e) {
        if (/code is wrong|expired|invalid/i.test((e as Error).message)) {
          setCodeState(Date.now() - sentAt > CODE_LIFE_MS ? "expired" : "wrong");
          return;
        }
        throw e;
      }
    });

  const back = () => {
    setStep("contact");
    setError(null);
    setPw("");
    setCode("");
    setCodeState("ok");
  };

  const top = (fn?: () => void) => (fn ? <BackButton onClick={fn} /> : <span />);

  /* A7: phone sign-in. The screen is here so students can find it; texts aren't switched on yet. */
  if (step === "phone") {
    return (
      <AuthShell
        top={top(() => setStep("contact"))}
        actions={
          <>
            <Button full disabled>Text me a code</Button>
            <Button full kind="quiet" onClick={() => setStep("contact")}>Use email instead</Button>
          </>
        }
      >
        <Heading title="Use your phone number" sub="We will text you a code." />
        <div className="flex flex-col gap-5">
          <Field label="Phone number" inputMode="tel" autoComplete="tel" placeholder="0803 000 0000" disabled />
          <Banner icon="bell">Texts are not switched on yet. Use your email for now.</Banner>
        </div>
      </AuthShell>
    );
  }

  /* A6, with its wrong-password, signing-in and too-many-tries states. */
  if (step === "password") {
    const until = lock?.until ?? 0;
    return (
      <form onSubmit={(e) => { e.preventDefault(); if (password && !locked) signIn(); }}>
        <AuthShell
          top={top(back)}
          actions={
            locked ? (
              <>
                <Button full loading={busy} working="Sending" onClick={() => run(() => goCode(true))}>Email me a code</Button>
                <Button full disabled>Sign in</Button>
              </>
            ) : (
              <Button full type="submit" loading={busy} working="Signing in" disabled={!password}>Sign in</Button>
            )
          }
        >
          {banner && <div className="pt-2">{banner}</div>}
          <Heading title="Welcome back" sub={<span className="break-all">{email}</span>} />
          {locked ? (
            <Banner tone="warn" icon="stopwatch" title="Too many tries">
              You can try again in {mmss(until - now)}, or email yourself a code now.
            </Banner>
          ) : null}
          {locked ? (
            error && <div className="pt-4"><Banner tone="bad" icon="report">{error}</Banner></div>
          ) : (
            <div className="flex flex-col gap-5">
              <Field
                ref={pwRef}
                label="Password"
                password
                placeholder="Your password"
                value={password}
                autoComplete="current-password"
                disabled={busy}
                onChange={(e) => { setPw(e.target.value); setError(null); }}
                error={error}
              />
              {!busy && (
                <Button kind="quiet" onClick={() => run(() => goCode(true))}>Forgot password? Email me a code</Button>
              )}
            </div>
          )}
        </AuthShell>
      </form>
    );
  }

  /* A8 and A9, plus "Code expired". */
  if (step === "code") {
    const expired = codeState === "expired";
    const wrong = codeState === "wrong";
    const resend = () => run(() => goCode(reset));
    return (
      <form onSubmit={(e) => { e.preventDefault(); if (code.length >= 6 && !expired) verify(); }}>
        <AuthShell
          top={top(back)}
          actions={
            expired ? (
              <Button full loading={busy} working="Sending" onClick={resend}>Send a new code</Button>
            ) : (
              <>
                <Button full type="submit" loading={busy} working="Checking" disabled={code.length < OTP_LENGTH}>Continue</Button>
                {wrong && <Button full kind="quiet" disabled={busy || resendIn > 0} onClick={resend}>Send a new code</Button>}
              </>
            )
          }
        >
          <Heading
            title={reset ? "Reset your password" : "Check your email"}
            sub={
              expired ? (
                <>The code we sent to <span className="break-all">{email}</span> has run out.</>
              ) : (
                reset ? (
                <>We sent a reset code to <span className="break-all">{email}</span>. Type it here, or tap the button in the email. You&apos;ll choose a new password next.</>
              ) : (
                <>Type the code we sent to <span className="break-all">{email}</span>, or tap the link in it.</>
              )
              )
            }
          />
          {expired ? (
            <Banner tone="warn" icon="stopwatch" title="This code has expired">Use the newest code we send you.</Banner>
          ) : (
            <div className="flex flex-col gap-5">
              <CodeBoxes value={code} onChange={(v) => { setCode(v); setCodeState("ok"); setError(null); }} error={wrong} disabled={busy} autoFocus />
              {wrong ? (
                <Banner tone="bad" icon="report" title="That code is not right">Check the newest email and try again.</Banner>
              ) : resendIn > 0 ? (
                <span className="text-[15px] text-ink3">Send a new code in <span className="tabular-nums">{mmss(resendIn)}</span></span>
              ) : (
                <button type="button" disabled={busy} onClick={resend} className="self-start rounded-lg py-1 text-[15px] font-bold text-ink hover:underline focus-visible:ring-2 focus-visible:ring-ink">
                  Send a new code
                </button>
              )}
              {error && <Banner tone="bad" icon="report">{error}</Banner>}
            </div>
          )}
        </AuthShell>
      </form>
    );
  }

  /* A5 */
  return (
    <form onSubmit={(e) => { e.preventDefault(); next(); }} noValidate>
      <AuthShell
        top={top(onBack)}
        actions={<Button full type="submit" loading={busy} working="Checking" disabled={!configured}>Continue</Button>}
      >
        {banner && <div className="pt-2">{banner}</div>}
        <Heading title="Sign in or create an account" sub={intro ?? "New here? We will email you a code, then you pick a password."} />
        <div className="flex flex-col gap-5">
          <Field
            label="Email"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoFocus
            placeholder="you@example.com"
            value={raw}
            onChange={(e) => { setRaw(e.target.value); setEmailError(null); setError(null); }}
            error={emailError ?? error}
          />
          {!configured && <Banner tone="warn">Sign-in isn&apos;t set up yet: add the Supabase keys to .env.local.</Banner>}
          <Button kind="quiet" onClick={() => { setStep("phone"); setError(null); }}>Use a phone number instead</Button>
        </div>
      </AuthShell>
    </form>
  );
}

/** A10 (new account) and A11 (after "Forgot password?"): shown to any signed-in account without a password. */
export function PasswordGate() {
  const { me, setPassword, signOut } = useAuth();
  const [pw, setPw] = useState("");
  const [again, setAgain] = useState("");
  const [left, setLeft] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isNew = !me?.onboarded;
  const tooShort = pw.length > 0 && pw.length < 8 && (left || again.length > 0);
  const mismatch = again.length >= pw.length && again.length > 0 && again !== pw;
  const ok = pw.length >= 8 && pw === again;

  async function save() {
    setBusy(true);
    setError(null);
    try {
      await setPassword(pw);
    } catch (e) {
      setError(authMessage((e as Error).message));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={(e) => { e.preventDefault(); if (ok) save(); }}>
      <AuthShell
        top={<span />}
        actions={
          <>
            <Button full type="submit" loading={busy} working="Saving" disabled={!ok}>Save password</Button>
            <Button full kind="quiet" onClick={signOut}>Sign out</Button>
          </>
        }
      >
        <Heading title={isNew ? "Create a password" : "Set a new password"} sub={isNew ? "At least 8 characters." : "This replaces your old one."} />
        <div className="flex flex-col gap-5">
          <Field
            label={isNew ? "Password" : "New password"}
            password
            autoFocus
            autoComplete="new-password"
            value={pw}
            onBlur={() => setLeft(true)}
            onChange={(e) => { setPw(e.target.value); setError(null); }}
            error={tooShort ? "Use at least 8 characters" : undefined}
          />
          <Field
            label="Type it again"
            password
            autoComplete="new-password"
            value={again}
            onChange={(e) => { setAgain(e.target.value); setError(null); }}
            error={mismatch ? "The two passwords don't match" : undefined}
            accepted={ok ? <span className="flex items-center gap-2"><Icon name="check" size={18} />Both match</span> : undefined}
          />
          {error && <Banner tone="bad" icon="report">{error}</Banner>}
        </div>
      </AuthShell>
    </form>
  );
}
