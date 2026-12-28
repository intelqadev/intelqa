import type { CSSProperties } from "react";
import { BookingForm } from "@/components/site/booking-form";
import { CONTACT } from "@/components/site/content";
import { pageMeta } from "@/components/site/meta";
import { SiteShell } from "@/components/site/shell";
import { Label, Num, Words, Wrap } from "@/components/site/ui";

export const metadata = pageMeta(
  "/book",
  "Book a session · IntelQA",
  "Book a demo for your tutorial centre, a walkthrough for your school, help for a student or parent, or a chat about partnerships.",
);

export default function Book() {
  return (
    <SiteShell current="/book">
      <div className="relative isolate">
        <div className="absolute inset-x-0 top-0 -z-[2] h-[640px] bg-gradient-to-b from-[var(--s-wash)] to-transparent" aria-hidden />
        <div className="s-page-ghost" aria-hidden>
          <span>Book</span>
        </div>
      <Wrap className="grid gap-10 pt-[112px] pb-16 lg:grid-cols-[1fr_1.5fr] lg:gap-16 lg:pt-[176px] lg:pb-24">
        <div className="flex flex-col gap-7 lg:sticky lg:top-32 lg:self-start">
          <div className="flex flex-col gap-5">
            <span className="s-in self-start"><Label>Book a session</Label></span>
            <h1 className="text-[44px] leading-[0.98] font-[750] tracking-[-0.05em] text-ink sm:text-[56px] lg:text-[64px]" style={{ textWrap: "balance" }}>
              <Words text="Talk to a person at IntelQA" delay={80} />
            </h1>
            <p className="s-in text-[18px] leading-relaxed text-ink2 lg:text-[20px]" style={{ "--d": "350ms" } as CSSProperties}>A call with someone from our team. It is free, and there is no obligation.</p>
          </div>
          <ol className="s-in hidden flex-col gap-5 px-1 lg:flex" style={{ "--d": "450ms" } as CSSProperties}>
            {[
              ["Tell us what you need", "Pick the kind of session and a time that suits you."],
              ["We confirm by email", "Within one working day, with a time that works."],
              ["We talk it through", "A demo, a walkthrough or help, whichever you asked for."],
            ].map(([t, b], i) => (
              <li key={t} className="flex gap-4">
                <Num n={i + 1} size={40} />
                <span className="flex flex-col gap-0.5">
                  <strong className="text-[17px] font-bold">{t}</strong>
                  <span className="text-[15px] text-ink3">{b}</span>
                </span>
              </li>
            ))}
          </ol>
          <p className="px-1 text-[15px] text-ink3">
            Prefer email? Write to{" "}
            <a href={`mailto:${CONTACT.hello}`} className="font-bold text-ink underline underline-offset-4">{CONTACT.hello}</a>.
          </p>
        </div>
        <div className="s-in rounded-[32px] border-[1.5px] border-line bg-surface p-5 shadow-[var(--s-lift)] sm:p-8 lg:p-10" style={{ "--d": "250ms" } as CSSProperties}>
          <BookingForm />
        </div>
      </Wrap>
      </div>
    </SiteShell>
  );
}
