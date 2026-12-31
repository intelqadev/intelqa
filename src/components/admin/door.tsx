"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { authMessage, useAuth, type Contact } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import { appUrl } from "@/lib/hosts";
import { Logo } from "@/components/ui/logo";
import { Button } from "@/components/ui/button";
import { CodeBoxes, Field, OTP_LENGTH } from "@/components/ui/form";
import { Icon } from "@/components/ui/icon";
import { siteUrl } from "@/lib/hosts";

const STEPS = ["Upload", "Read", "Review", "Publish"];

/** K1 / K2 frame: the form on white at the left, the four pipeline steps on sky at the right. */
export function Door({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh bg-bg text-ink">
      <div className="flex w-full flex-col px-6 pt-8 pb-10 sm:px-12 lg:w-[44.5%] lg:max-w-[640px] lg:px-[88px] lg:pt-10">
        <Logo size={32} />
        <a href={siteUrl("/")} className="mt-2 w-fit rounded-md py-1 text-[14px] font-semibold text-ink2 hover:text-ink">IntelQA website</a>
        <div className="flex flex-1 flex-col justify-center py-12">
          <div className="flex w-full max-w-[460px] flex-col gap-5">{children}</div>
        </div>
      </div>
      <aside className="hidden flex-1 flex-col justify-between bg-sky px-20 pt-[280px] pb-[72px] text-navy lg:flex" aria-label="How a paper goes live">
        <ol className="flex flex-col gap-4">
          {STEPS.map((s, i) => (
            <li key={s} className="flex items-center gap-4">
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white text-[15px] font-bold">{i + 1}</span>
              <span className="font-display text-[38px] font-extrabold tracking-[-0.02em]">{s}</span>
            </li>
          ))}
        </ol>
        <p className="text-[18px]">Nothing goes live until a person has checked every question and its answer.</p>
      </aside>
    </div>
  );
}

/** K2: signed in, but as a student. */
export function NoAccess() {
  const { me, signOut } = useAuth();
  const router = useRouter();
  return (
    <Door>
      <span className="flex h-12 w-12 items-center justify-center rounded-[14px] bg-raised text-ink"><Icon name="report" size={22} /></span>
      <h1 className="font-display text-[32px] leading-[1.1] font-extrabold tracking-[-0.02em] lg:text-[38px]">This account doesn&apos;t have admin access</h1>
      <p className="text-[17px] leading-relaxed text-ink">
        Ask a super admin to invite {me?.email ?? me?.phone ?? "this account"}, or sign in with another account.
      </p>
      <Button full onClick={async () => { await signOut(); router.replace("/admin/sign-in"); }}>Use another account</Button>
      <a href={appUrl("/home")} className="flex h-12 items-center justify-center rounded-[12px] text-[16px] font-bold text-ink hover:bg-raised">Go to the student app</a>
    </Door>
  );
}

/**
 * K1 form: email and password together. Accounts with no password yet (a new admin's first visit)
 * get an 8-digit code instead, then the app asks them to pick a password.
 */
export function AdminSignIn() {
  const { lookup, sendCode, verifyCode, signInWithPassword } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [step, setStep] = useState<"form" | "code">("form");
  const [reset, setReset] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resendIn, setResendIn] = useState(0);
  const pwRef = useRef<HTMLInputElement>(null);
  const configured = typeof window === "undefined" || !!supabase();

  const clean = email.trim().toLowerCase();
  const contact: Contact | null = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean) ? { email: clean } : null;

  useEffect(() => {
    if (resendIn <= 0) return;
    const t = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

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

  const toCode = async (isReset: boolean) => {
    await sendCode(contact!, { reset: isReset });
    setReset(isReset);
    setCode("");
    setStep("code");
    setResendIn(60);
  };

  const submit = () =>
    run(async () => {
      if (!contact) return setError("Enter the email your invite went to.");
      const method = await lookup(contact);
      if (method === "code") return toCode(false);
      if (!password) {
        pwRef.current?.focus();
        return setError("Enter your password.");
      }
      await signInWithPassword(contact, password);
    });

  if (step === "code") {
    return (
      <form className="flex flex-col gap-5" onSubmit={(e) => { e.preventDefault(); if (code.length === OTP_LENGTH) run(() => verifyCode(contact!, code, { reset })); }}>
        <h1 className="font-display text-[32px] leading-[1.1] font-extrabold tracking-[-0.02em]">{reset ? "Reset your password" : "Check your email"}</h1>
        <p className="text-[16px] leading-relaxed text-ink2">
          We sent a code to <strong className="text-ink">{clean}</strong>.{" "}
          <button type="button" className="font-bold text-ink underline underline-offset-2" onClick={() => { setStep("form"); setError(null); }}>Change</button>
        </p>
        <CodeBoxes value={code} onChange={(v) => { setCode(v); setError(null); }} error={!!error} autoFocus />
        {error && <span className="text-[14px] font-semibold text-bad-text" role="alert">{error}</span>}
        <Button full type="submit" loading={busy} working="Checking" disabled={code.length < OTP_LENGTH}>{reset ? "Continue" : "Sign in"}</Button>
        {resendIn > 0 ? (
          <span className="text-center text-[14px] text-ink3">No email? Check spam, or send a new code in {resendIn}s</span>
        ) : (
          <button type="button" disabled={busy} onClick={() => run(() => toCode(reset))} className="h-11 self-center text-[15px] font-bold text-ink">Send a new code</button>
        )}
      </form>
    );
  }

  return (
    <form className="flex flex-col gap-5" onSubmit={(e) => { e.preventDefault(); submit(); }}>
      <div className="flex flex-col gap-3">
        <h1 className="font-display text-[32px] leading-[1.1] font-extrabold tracking-[-0.02em] lg:text-[34px]">Turn past papers into practice</h1>
        <p className="text-[17px] leading-relaxed text-ink2">Most papers go from upload to published in under ten minutes.</p>
      </div>
      <Field label="Email" type="email" autoComplete="email" autoFocus value={email} onChange={(e) => { setEmail(e.target.value); setError(null); }} />
      <Field ref={pwRef} label="Password" password autoComplete="current-password" value={password} onChange={(e) => { setPassword(e.target.value); setError(null); }} />
      {error && <span className="text-[14px] font-semibold text-bad-text" role="alert">{error}</span>}
      {!configured && <span className="text-[14px] text-flag-text">Sign-in isn&apos;t set up yet: add the Supabase keys to .env.local.</span>}
      <Button full type="submit" loading={busy} working="Signing in" disabled={!configured}>Sign in</Button>
      <button
        type="button"
        disabled={busy || !contact}
        onClick={() => run(() => toCode(true))}
        className="h-11 self-center text-[15px] font-bold text-ink disabled:text-ink4"
      >
        Forgot password? Email me a code
      </button>
    </form>
  );
}
