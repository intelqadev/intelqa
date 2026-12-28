"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Choice, Field } from "@/components/ui/form";
import { Icon, type Glyph } from "@/components/ui/icon";
import { Banner } from "@/components/ui/kit";
import { CONTACT } from "./content";

/*
 * "Book a session" form → POST /api/public/bookings (contract: Site bookings).
 * The API's `kind` values are demo | centre | school | student; "Partnership or ambassador" is sent as
 * `demo`, the one kind the other three don't use.
 */

type Kind = "centre" | "school" | "student" | "demo";
const TYPES: { kind: Kind; title: string; sub: string; glyph: Glyph }[] = [
  { kind: "centre", title: "Product demo for a tutorial centre", sub: "See the dashboard, set up your centre", glyph: "building" },
  { kind: "school", title: "Walkthrough for a school or department", sub: "Course reps, lecturers, departments", glyph: "layers" },
  { kind: "student", title: "Help for a student or parent", sub: "Getting started, paying, using the app", glyph: "profile" },
  { kind: "demo", title: "Partnership or ambassador", sub: "Work with us or represent your campus", glyph: "users" },
];
const TIMES = ["Morning", "Afternoon", "Evening"] as const;
type Time = (typeof TIMES)[number];

type Values = { name: string; email: string; phone: string; organisation: string; role: string; interest: string; date: string; message: string; website: string };
type Errors = Partial<Record<"kind" | keyof Values, string>>;
type Status = { s: "idle" } | { s: "sending" } | { s: "sent"; first: string } | { s: "failed"; msg: string } | { s: "limited"; msg: string } | { s: "closed" };

const EMPTY: Values = { name: "", email: "", phone: "", organisation: "", role: "", interest: "", date: "", message: "", website: "" };

/** Local yyyy-mm-dd for today. */
function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function check(kind: Kind | null, v: Values): Errors {
  const e: Errors = {};
  if (!kind) e.kind = "Pick what the session is for.";
  const name = v.name.trim();
  if (name.length < 2) e.name = "Add your name.";
  else if (name.length > 80) e.name = "That name is too long. Keep it under 80 characters.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email.trim())) e.email = "Check your email address, for example ada@gmail.com.";
  const phone = v.phone.trim();
  if (!/^\+?[\d\s\-()]{7,20}$/.test(phone) || phone.replace(/\D/g, "").length < 7) e.phone = "Check your phone number, for example 0803 123 4567.";
  if ((kind === "centre" || kind === "school") && !v.organisation.trim()) e.organisation = kind === "centre" ? "Add your centre's name." : "Add your school or department.";
  if (v.date) {
    if (v.date < today()) e.date = "Pick a date from today on.";
    else {
      const [y, m, d] = v.date.split("-").map(Number);
      const day = new Date(y, m - 1, d).getDay();
      if (day === 0 || day === 6) e.date = "We run sessions Monday to Friday. Pick a weekday.";
    }
  }
  if (v.message.length > 1000) e.message = `Keep the message under 1,000 characters (${v.message.length} now).`;
  return e;
}

export function BookingForm() {
  const [kind, setKind] = useState<Kind | null>(null);
  const [time, setTime] = useState<Time | null>(null);
  const [v, setV] = useState<Values>(EMPTY);
  const [errors, setErrors] = useState<Errors>({});
  const [tried, setTried] = useState(false);
  const [status, setStatus] = useState<Status>({ s: "idle" });
  const form = useRef<HTMLFormElement>(null);
  const dateRef = useRef<HTMLInputElement>(null);
  const done = useRef<HTMLDivElement>(null);

  // The earliest date depends on the visitor's clock, so it is set after load (the page itself is static).
  useEffect(() => {
    if (dateRef.current) dateRef.current.min = today();
  }, []);

  useEffect(() => {
    if (status.s === "sent") done.current?.focus();
  }, [status.s]);

  const set = (k: keyof Values) => (e: { target: { value: string } }) => {
    const next = { ...v, [k]: e.target.value };
    setV(next);
    // After the first try, keep the messages in step with what is typed.
    if (tried) setErrors(check(kind, next));
  };

  const pickKind = (k: Kind) => {
    setKind(k);
    if (tried) setErrors(check(k, v));
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (status.s === "sending") return;
    setTried(true);
    const errs = check(kind, v);
    setErrors(errs);
    if (Object.keys(errs).length) {
      // Move to the first problem so keyboard and screen-reader users land on it.
      requestAnimationFrame(() => form.current?.querySelector<HTMLElement>("[aria-invalid='true'], [data-error='kind'] button")?.focus());
      return;
    }
    setStatus({ s: "sending" });
    const showOrg = kind === "centre" || kind === "school";
    const body = {
      kind,
      name: v.name.trim(),
      email: v.email.trim(),
      phone: v.phone.trim(),
      organisation: showOrg ? v.organisation.trim() || undefined : undefined,
      role: v.role.trim() || undefined,
      interest: v.interest.trim() || undefined,
      preferredDate: v.date || undefined,
      preferredTime: time ?? undefined,
      message: v.message.trim() || undefined,
      website: v.website,
    };
    try {
      const res = await fetch("/api/public/bookings", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      if (res.ok) return setStatus({ s: "sent", first: v.name.trim().split(/\s+/)[0] });
      if (res.status === 404) return setStatus({ s: "closed" });
      if (res.status === 429) return setStatus({ s: "limited", msg: data?.error ?? "You've sent a few requests already. Try again in an hour." });
      setStatus({ s: "failed", msg: data?.error ?? "Something went wrong on our side. Try again in a moment." });
    } catch {
      setStatus({ s: "failed", msg: "We couldn't reach IntelQA. Check your connection and try again." });
    }
  }

  if (status.s === "sent") {
    return (
      <div ref={done} tabIndex={-1} className="site-rise flex flex-col items-start gap-4 rounded-[28px] bg-ok-tint p-7 outline-none lg:p-10" role="status">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-ok text-white"><Icon name="check" size={28} weight={2.6} /></span>
        <h2 className="font-display text-[30px] leading-tight tracking-[-0.02em] text-ink">Thanks, {status.first}.</h2>
        <p className="text-[18px] leading-relaxed text-ink">We&apos;ll email you within one working day to confirm a time.</p>
        <p className="text-[15px] text-ink2">Nothing yet? Check your spam folder, or write to {CONTACT.hello}.</p>
      </div>
    );
  }

  const showOrg = kind === "centre" || kind === "school";
  const sending = status.s === "sending";
  const email = `mailto:${CONTACT.hello}?subject=${encodeURIComponent("Booking a session")}`;

  return (
    <form ref={form} onSubmit={submit} noValidate className="flex flex-col gap-7" aria-describedby="book-required">
      {status.s === "closed" && (
        <Banner tone="warn" icon="info" title="Booking isn't open yet">
          Email us at <a href={email} className="font-bold underline">{CONTACT.hello}</a> and we&apos;ll find a time with you.
        </Banner>
      )}
      {status.s === "limited" && (
        <Banner tone="warn" icon="clock" title="Too many requests for now">
          {status.msg} You can also email <a href={email} className="font-bold underline">{CONTACT.hello}</a>.
        </Banner>
      )}
      {status.s === "failed" && (
        <Banner tone="bad" icon="alert" title="Your request didn't go through" action={<Button kind="secondary" size="sm" type="submit">Try again</Button>}>
          {status.msg}
        </Banner>
      )}

      <fieldset className="flex flex-col gap-3" data-error={errors.kind ? "kind" : undefined}>
        <legend className="pb-3 text-[14px] font-bold text-ink">What is the session for?</legend>
        <div className="grid gap-3 md:grid-cols-2">
          {TYPES.map((t) => (
            <Choice key={t.kind} title={t.title} sub={t.sub} glyph={t.glyph} chosen={kind === t.kind} onClick={() => pickKind(t.kind)} />
          ))}
        </div>
        {errors.kind && (
          <span className="flex items-start gap-1.5 text-[14px] font-semibold text-bad-text" role="alert">
            <span className="mt-px"><Icon name="report" size={16} /></span>
            {errors.kind}
          </span>
        )}
      </fieldset>

      <div className="grid gap-5 md:grid-cols-2">
        <Field label="Your name" name="name" autoComplete="name" value={v.name} onChange={set("name")} error={errors.name} placeholder="Ada Okafor" maxLength={80} />
        <Field label="Email" name="email" type="email" autoComplete="email" inputMode="email" value={v.email} onChange={set("email")} error={errors.email} placeholder="ada@gmail.com" />
        <Field label="Phone number" name="phone" type="tel" autoComplete="tel" inputMode="tel" value={v.phone} onChange={set("phone")} error={errors.phone} placeholder="0803 123 4567" hint="WhatsApp is fine." />
        {showOrg && (
          <Field
            label={kind === "centre" ? "Centre name" : "School or department"}
            name="organisation"
            autoComplete="organization"
            value={v.organisation}
            onChange={set("organisation")}
            error={errors.organisation}
            placeholder={kind === "centre" ? "FinePoint Tutors, Lekki" : "University of Ilorin, Biochemistry"}
            maxLength={120}
          />
        )}
        <Field label="Your role (optional)" name="role" value={v.role} onChange={set("role")} placeholder={kind === "student" ? "Student or parent" : "Owner, tutor, course rep"} maxLength={80} />
        <Field label="Exam or level (optional)" name="interest" value={v.interest} onChange={set("interest")} placeholder="ICAN Foundation, UTME 2027, 100 level" maxLength={80} />
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <Field ref={dateRef} label="Preferred date (optional)" name="date" type="date" value={v.date} onChange={set("date")} error={errors.date} hint="Monday to Friday." />
        <fieldset className="flex flex-col gap-2">
          <legend className="pb-2 text-[14px] font-bold text-ink">Preferred time (optional)</legend>
          <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Preferred time">
            {TIMES.map((t) => (
              <button
                key={t}
                type="button"
                role="radio"
                aria-checked={time === t}
                onClick={() => setTime(time === t ? null : t)}
                className={`h-[52px] rounded-[14px] text-[15px] font-bold transition-colors duration-[120ms] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink ${
                  time === t ? "bg-sky text-navy" : "border-[1.5px] border-line bg-surface text-ink hover:bg-raised"
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </fieldset>
      </div>

      <label className="flex flex-col gap-2">
        <span className="text-[14px] font-bold text-ink">Anything we should know? (optional)</span>
        <textarea
          name="message"
          rows={5}
          value={v.message}
          onChange={set("message")}
          aria-invalid={errors.message ? true : undefined}
          placeholder="How many students you have, which exams, what you'd like to see."
          className={`w-full rounded-[14px] border-[1.5px] bg-surface px-4 py-3 text-[16px] leading-relaxed text-ink outline-none transition-colors duration-[120ms] placeholder:text-ink4 ${errors.message ? "border-bad" : "border-line focus:border-ink"}`}
        />
        {errors.message ? (
          <span className="flex items-start gap-1.5 text-[14px] font-semibold text-bad-text" role="alert"><span className="mt-px"><Icon name="report" size={16} /></span>{errors.message}</span>
        ) : (
          <span className="text-[14px] text-ink3">{v.message.length > 800 ? `${1000 - v.message.length} characters left` : "Up to 1,000 characters."}</span>
        )}
      </label>

      {/* Honeypot: hidden from people and screen readers; bots fill it in. */}
      <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label>
          Website
          <input name="website" tabIndex={-1} autoComplete="off" value={v.website} onChange={set("website")} />
        </label>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <Button type="submit" loading={sending} working="Sending" className="w-full sm:w-auto">
          Book a session
        </Button>
        <span id="book-required" className="text-[14px] text-ink3">Name, email and phone are needed so we can reach you.</span>
      </div>
    </form>
  );
}
