"use client";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode, Suspense } from "react";
import { api, ApiError } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { useAuth } from "@/lib/auth";
import { setNext } from "@/lib/next-url";
import { appUrl, siteUrl } from "@/lib/hosts";
import { AuthForm } from "@/components/auth-form";
import { Check, Field, StepHeader } from "@/components/ui/form";
import { Banner, Skeleton, useToast } from "@/components/ui/kit";
import { Button, ButtonLink } from "@/components/ui/button";
import { Icon, type Glyph } from "@/components/ui/icon";
import { BankForm } from "@/components/partner/bank-form";
import { CentreBadge, CopyLink, FeatureList, PosterCard, SplitShell } from "@/components/partner/bits";
import { Select, StageChips } from "@/components/partner/controls";
import { printPoster } from "@/components/partner/qr";
import { copyText, defaultMessage, examNames, naira, shrinkImage, stageOptions, whatsappUrl } from "@/components/partner/util";
import type { AcceptResult, Invite, Overview, Share } from "@/components/partner/types";
import type { Me } from "@/lib/types";

type Step = "intro" | "signin" | "profile" | "bank" | "agree" | "live" | "poster" | "message";

const SUPPORT = "mailto:support@intelqa.app?subject=Partner%20setup%20link";
const AMB_PANEL = "for every payment from someone you bring, every semester.";

/**
 * Setup links (/invite/TOKEN) for centre owners (T1–T9), tutors, and ambassadors (M1–M4).
 * One page walks the steps; the server says where to start after Accept, so a half-finished
 * setup picks up where it stopped.
 */
function InvitePage() {
  const { token } = useParams<{ token: string }>();
  const router = useRouter();
  const { status, me } = useAuth();
  const inv = useApi<Invite>(`/public/invite/${token}`);
  const [step, setStep] = useState<Step>("intro");
  const [accepting, setAccepting] = useState(false);
  const [acceptError, setAcceptError] = useState<string | null>(null);
  const [live, setLive] = useState<{ code: string; link: string } | null>(null);
  const toast = useToast();
  const auto = useRef(false);

  const invite = inv.data;
  const amb = invite?.kind === "ambassador";
  const tutor = invite?.role === "tutor";
  const signedIn = status === "signedIn" && !!me && me.passwordSet !== false;

  async function accept() {
    setAccepting(true);
    setAcceptError(null);
    try {
      const r = await api<AcceptResult>("/partner/accept", { method: "POST", body: { token } });
      if (r.role === "tutor") return router.replace("/centre");
      if (r.next === "done") {
        if (r.kind === "ambassador") return router.replace("/me/ambassador");
        setStep("live");
      } else setStep(r.next === "agreement" ? "agree" : r.next);
    } catch (e) {
      setAcceptError((e as Error).message);
      if (step === "signin") setStep("intro");
    } finally {
      setAccepting(false);
    }
  }

  const start = () => {
    if (signedIn) return accept();
    // If they finish signing in through the emailed link instead, bring them back here.
    setNext(`/invite/${token}`);
    setStep("signin");
  };

  // T3: once the sign-in form has done its job, carry straight on.
  useEffect(() => {
    if (step !== "signin" || !signedIn || auto.current) return;
    auto.current = true;
    const t = setTimeout(() => void accept(), 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, signedIn]);

  if (inv.loading && !invite) {
    return (
      <SplitShell>
        <div className="flex flex-1 flex-col justify-center gap-4 py-10" aria-busy>
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-12 w-4/5" />
          <Skeleton className="h-12 w-3/5" />
          <Skeleton className="mt-6 h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      </SplitShell>
    );
  }

  if (!invite) {
    const notFound = inv.error?.status === 404;
    return (
      <SplitShell panel="mark">
        <DeadEnd
          glyph={notFound ? "link" : "offline"}
          title={notFound ? "We couldn't find this link" : "We couldn't open this link"}
          body={notFound ? "Check you copied all of it, or ask IntelQA for a new one." : inv.error?.message ?? "Something went wrong."}
          action={notFound ? <ButtonLink href={SUPPORT} external full>Message IntelQA</ButtonLink> : <Button full icon="refresh" onClick={inv.reload}>Try again</Button>}
        />
      </SplitShell>
    );
  }

  // T2
  if (invite.expired || (invite.used && !signedIn && step === "intro")) {
    const used = !invite.expired;
    return (
      <SplitShell panel="mark">
        <DeadEnd
          glyph={used ? "check" : "stopwatch"}
          title={used ? "This link has been used" : "This link has expired"}
          body={used ? `It has already set up ${invite.partnerName}. Sign in with that account to carry on.` : "Setup links work once and only for a few days. Ask IntelQA for a new one."}
          action={
            used ? (
              <ButtonLink href={amb ? "/me/ambassador" : "/centre"} full>Go to my dashboard</ButtonLink>
            ) : (
              <ButtonLink href={SUPPORT} external full>Message IntelQA</ButtonLink>
            )
          }
        />
      </SplitShell>
    );
  }

  const total = amb ? 3 : 4;
  const n = (s: Step) => ({ signin: 1, profile: amb ? 1 : 2, bank: amb ? 2 : 3, agree: amb ? 3 : 4 })[s as "signin"] ?? 1;
  const panelLine = amb ? AMB_PANEL : undefined;
  const link = live?.link ?? invite.link ?? appUrl(`/r/${invite.code}`);

  if (step === "live" || step === "poster" || step === "message") {
    return <Live step={step} setStep={setStep} link={link} code={live?.code ?? invite.code} name={invite.partnerName} toast={toast} />;
  }

  if (step === "signin") {
    return (
      <SplitShell logo={false} panelLine={panelLine}>
        {amb || tutor ? <BackOnly onBack={() => setStep("intro")} /> : <StepHeader step={1} of={total} onBack={() => setStep("intro")} />}
        <div className="flex flex-1 flex-col gap-4 pt-5">
          {accepting ? (
            <div className="flex items-center gap-3 rounded-[16px] bg-raised px-5 py-4 font-bold" role="status">
              <Icon name="clock" size={20} /> Setting up your account
            </div>
          ) : (
            <AuthForm intro={amb ? "Sign in with your IntelQA student account. You keep your streak and scores." : `This account becomes the owner of ${invite.partnerName}.`} />
          )}
        </div>
      </SplitShell>
    );
  }

  if (step === "profile") {
    return (
      <SplitShell logo={false} panelLine={panelLine}>
        <StepHeader step={n("profile")} of={total} onBack={() => setStep("intro")} />
        {amb ? <AboutYou me={me} onDone={() => setStep("bank")} /> : <AboutCentre invite={invite} onDone={() => setStep("bank")} />}
      </SplitShell>
    );
  }

  if (step === "bank") {
    return (
      <SplitShell logo={false} panelLine={panelLine}>
        <StepHeader step={n("bank")} of={total} onBack={() => setStep("profile")} />
        <h1 className="pt-5 pb-5 font-display text-[36px] leading-[1.08] font-extrabold tracking-[-0.02em] lg:text-[30px]">Where should we pay you?</h1>
        <BankForm checkLine={amb ? "Check this is you before you save." : "Check this is your centre before you save."} onSaved={() => setStep("agree")} />
      </SplitShell>
    );
  }

  if (step === "agree") {
    return (
      <SplitShell logo={false} panelLine={panelLine}>
        <StepHeader step={n("agree")} of={total} onBack={() => setStep("bank")} />
        <Agreement
          invite={invite}
          onDone={(r) => {
            if (amb) return router.replace("/me/ambassador");
            setLive(r);
            setStep("live");
          }}
        />
      </SplitShell>
    );
  }

  // T1 / M1, and the tutor's version.
  const shownLink = link.replace(/^https?:\/\//, "");
  const items: { glyph: Glyph; title: string; sub: string }[] = tutor
    ? [
        { glyph: "award", title: "Your students' scorecards", sub: "Only for students who agreed to share" },
        { glyph: "cards", title: "Upload notes", sub: "They become flashcards for your class" },
        { glyph: "lock", title: "No money details", sub: "Earnings and the bank stay with the owner" },
      ]
    : [
        { glyph: "share", title: "Your own link", sub: shownLink },
        { glyph: "gem", title: `${naira(invite.commissionNaira)} for every payment`, sub: amb ? "Every semester they renew" : "Renewals too" },
        { glyph: "refresh", title: "Paid automatically", sub: amb ? "Straight to your bank" : "Straight to your bank, through Paystack" },
      ];
  const title = tutor ? `Join ${invite.partnerName}` : amb ? `Become an ambassador for ${invite.institutionName ?? invite.partnerName}` : `Set up ${invite.partnerName}`;

  return (
    <SplitShell panel={tutor ? "mark" : "money"} panelLine={panelLine}>
      <div className="flex flex-1 flex-col justify-end gap-6 pt-10 lg:flex-none lg:justify-start lg:pt-[110px]">
        <div className="flex flex-col gap-3">
          <span className="text-[16px] font-bold lg:text-[13px]">{tutor ? `${invite.partnerName} invited you` : "IntelQA invited you"}</span>
          <h1 className="font-display text-[48px] leading-[1.05] font-extrabold tracking-[-0.03em] lg:text-[36px]" style={{ textWrap: "balance" }}>
            {title}
          </h1>
        </div>
        <FeatureList items={items} />
        {acceptError && <Banner tone="bad" icon="report" title="We couldn't accept this">{acceptError}</Banner>}
      </div>
      <div className="mt-auto pt-10 lg:mt-0 lg:pt-8">
        <Button full loading={accepting} working="Opening" onClick={start}>
          {amb || tutor ? "Accept" : "Accept and set up"}
        </Button>
      </div>
    </SplitShell>
  );
}

function BackOnly({ onBack }: { onBack: () => void }) {
  return (
    <div className="pt-2">
      <button type="button" onClick={onBack} aria-label="Back" className="-ml-2 flex h-11 w-11 items-center justify-center rounded-xl hover:bg-raised">
        <Icon name="back" size={24} />
      </button>
    </div>
  );
}

/** T2 and friends: icon tile, a headline, one line, one button. */
function DeadEnd({ glyph, title, body, action }: { glyph: Glyph; title: string; body: string; action: ReactNode }) {
  return (
    <>
      <div className="flex flex-1 flex-col justify-center gap-3 lg:flex-none lg:pt-[200px]">
        <span className="flex h-16 w-16 items-center justify-center rounded-[16px] bg-raised lg:h-10 lg:w-10 lg:rounded-[10px]">
          <Icon name={glyph} size={22} />
        </span>
        <h1 className="font-display text-[40px] leading-tight font-extrabold tracking-[-0.02em] lg:text-[30px]">{title}</h1>
        <p className="text-[18px] leading-snug lg:text-[15px] lg:text-ink2">{body}</p>
      </div>
      <div className="mt-auto pt-8 lg:mt-0">{action}</div>
    </>
  );
}

/** T4: logo, the name students see, area, phone and the levels taught. */
function AboutCentre({ invite, onDone }: { invite: Invite; onDone: () => void }) {
  const ov = useApi<Overview>("/partner/overview");
  const paths = useApi<Parameters<typeof stageOptions>[0]>("/catalog/paths");
  if (ov.loading && !ov.data) return <FormSkeleton />;
  const p = ov.data?.partner;
  return (
    <CentreForm
      initial={{ name: p?.name ?? invite.partnerName, area: p?.area ?? "", phone: p?.phone ?? "", stages: p?.stages ?? [], logoUrl: p?.logoUrl ?? null }}
      options={stageOptions(paths.data, p?.stages ?? [])}
      optionsError={paths.error && !paths.data ? paths.reload : null}
      onDone={onDone}
    />
  );
}

function FormSkeleton() {
  return (
    <div className="flex flex-col gap-5 pt-6" aria-busy>
      <Skeleton className="h-10 w-3/4" />
      <Skeleton className="h-16 w-40 rounded-full" />
      <Skeleton className="h-[52px] w-full" />
      <Skeleton className="h-[52px] w-full" />
      <Skeleton className="h-[52px] w-full" />
    </div>
  );
}

const initialsOf = (s: string) => s.split(/\s+/).filter(Boolean).map((w) => w[0]).join("").slice(0, 2).toUpperCase() || "?";

function CentreForm({
  initial,
  options,
  optionsError,
  onDone,
}: {
  initial: { name: string; area: string; phone: string; stages: string[]; logoUrl: string | null };
  options: string[];
  optionsError: (() => void) | null;
  onDone: () => void;
}) {
  const [name, setName] = useState(initial.name);
  const [area, setArea] = useState(initial.area);
  const [phone, setPhone] = useState(initial.phone);
  const [stages, setStages] = useState(initial.stages);
  const [logo, setLogo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);

  const phoneOk = phone.replace(/\D/g, "").length >= 10;
  const ok = name.trim().length >= 2 && area.trim().length >= 2 && phoneOk && stages.length > 0;

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      await api("/partner/profile", { method: "PATCH", body: { name: name.trim(), area: area.trim(), phone: phone.trim(), stages, ...(logo ? { logo } : {}) } });
      onDone();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="flex flex-col gap-2 pt-5 pb-5">
        <h1 className="font-display text-[36px] leading-[1.08] font-extrabold tracking-[-0.02em] lg:text-[30px]">About your centre</h1>
        <p className="text-[17px] leading-snug text-ink2 lg:text-[15px]">Students see your logo and name on their welcome screen.</p>
      </div>
      <div className="flex flex-col gap-5">
        <div className="flex items-center gap-4">
          <CentreBadge logoUrl={logo ?? initial.logoUrl} initials={initialsOf(name)} size={84} />
          <Button kind="secondary" size="md" icon="plus" onClick={() => file.current?.click()}>
            {logo || initial.logoUrl ? "Change logo" : "Add your logo"}
          </Button>
          <input
            ref={file}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              try {
                setLogo(await shrinkImage(f));
              } catch (err) {
                setError((err as Error).message);
              }
            }}
          />
        </div>
        <Field label="Name students see" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} />
        <Field label="Area" placeholder="Yaba, Lagos" value={area} onChange={(e) => setArea(e.target.value)} maxLength={60} />
        <Field label="Phone" type="tel" inputMode="tel" placeholder="0803 000 0000" value={phone} onChange={(e) => setPhone(e.target.value)} />
        <div className="flex flex-col gap-2">
          <span className="text-[14px] font-bold">Levels you teach</span>
          {optionsError ? (
            <Banner tone="bad" icon="report" action={<Button size="sm" kind="secondary" onClick={optionsError}>Try again</Button>}>We couldn&apos;t load the exam levels.</Banner>
          ) : (
            <StageChips options={options} value={stages} onChange={setStages} />
          )}
        </div>
        {error && <Banner tone="bad" icon="report">{error}</Banner>}
      </div>
      <div className="mt-auto pt-8">
        <Button full disabled={!ok} loading={busy} working="Saving" onClick={save}>Continue</Button>
      </div>
    </>
  );
}

type Inst = { id: string; name: string; status: string };
type Faculty = { id: string; name: string; departments: { id: string; name: string }[] };

/** M2: an ambassador keeps their student account; we confirm school, department and level. */
function AboutYou({ me, onDone }: { me: Me | null; onDone: () => void }) {
  const [inst, setInst] = useState(me?.institution?.id ?? "");
  const [dept, setDept] = useState(me?.department?.id ?? "");
  const [level, setLevel] = useState(me?.level ? String(me.level) : "");
  const [social, setSocial] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const insts = useApi<{ institutions: Inst[] }>("/catalog/institutions");
  const facs = useApi<{ faculties: Faculty[] }>(inst ? `/catalog/institutions/${inst}/faculties` : null);
  const depts = (facs.data?.faculties ?? []).flatMap((f) => f.departments).sort((a, b) => a.name.localeCompare(b.name));

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      await api("/partner/profile", { method: "PATCH", body: { institutionId: inst, departmentId: dept || undefined, level: level ? Number(level) : undefined, social: social.trim() || undefined } });
      onDone();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const loadError = (insts.error && !insts.data) || (facs.error && !facs.data);

  return (
    <>
      <div className="flex flex-col gap-2 pt-5 pb-5">
        <h1 className="font-display text-[36px] leading-[1.08] font-extrabold tracking-[-0.02em] lg:text-[30px]">About you</h1>
        <p className="text-[17px] leading-snug text-ink2 lg:text-[15px]">You keep your student account, your streak and your scores.</p>
      </div>
      <div className="flex flex-col gap-5">
        {loadError && (
          <Banner tone="bad" icon="report" title="We couldn't load the school list" action={<Button size="sm" kind="secondary" onClick={() => { insts.reload(); facs.reload(); }}>Try again</Button>}>
            Check your connection.
          </Banner>
        )}
        <Select
          label="University"
          value={inst}
          onChange={(v) => {
            setInst(v);
            setDept("");
          }}
          placeholder={insts.loading && !insts.data ? "Loading" : "Pick your school"}
          options={(insts.data?.institutions ?? []).filter((i) => i.status === "live" || i.id === inst).map((i) => ({ value: i.id, label: i.name }))}
        />
        <Select label="Department" value={dept} onChange={setDept} disabled={!inst} placeholder={facs.loading ? "Loading" : "Pick your department"} options={depts.map((d) => ({ value: d.id, label: d.name }))} />
        <Select label="Level" value={level} onChange={setLevel} placeholder="Pick your level" options={[100, 200, 300, 400, 500, 600, 700].map((l) => ({ value: String(l), label: `${l} level` }))} />
        <Field label="Instagram, X or TikTok" placeholder="Optional" value={social} onChange={(e) => setSocial(e.target.value)} maxLength={80} />
        {error && <Banner tone="bad" icon="report">{error}</Banner>}
      </div>
      <div className="mt-auto pt-8">
        <Button full disabled={!inst || !dept || !level} loading={busy} working="Saving" onClick={save}>Continue</Button>
      </div>
    </>
  );
}

/** T6 / M4: what we agree, in four (or three) lines, and the tick. */
function Agreement({ invite, onDone }: { invite: Invite; onDone: (r: { code: string; link: string }) => void }) {
  const [on, setOn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const amb = invite.kind === "ambassador";
  const cut = naira(invite.commissionNaira);
  const items: { glyph: Glyph; title: string; sub: string }[] = amb
    ? [
        { glyph: "gem", title: `${cut} per payment`, sub: "Every semester they pay." },
        { glyph: "profile", title: "First names only", sub: "You never see scores." },
        { glyph: "report", title: "No fake accounts", sub: "We stop payments if we find any." },
      ]
    : [
        { glyph: "gem", title: `${cut} per payment, renewals too`, sub: "Paystack pays you. No invoices." },
        { glyph: "profile", title: "Scores only from students who agree", sub: "Use them to help the student study, and nothing else." },
        { glyph: "award", title: "Prices stay as they are", sub: "Only IntelQA can give discounts." },
        { glyph: "calendar", title: "30 days' notice to end it", sub: "From either side." },
      ];

  const agree = async () => {
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ status: string; code: string; link: string }>("/partner/agree", { method: "POST" });
      onDone({ code: r.code, link: r.link });
    } catch (e) {
      setError((e as ApiError).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <h1 className="pt-5 pb-4 font-display text-[36px] leading-[1.08] font-extrabold tracking-[-0.02em] lg:text-[30px]">What we agree</h1>
      <FeatureList items={items} />
      <div className="flex flex-col pt-6">
        <Check title={amb ? "I agree" : `I agree for ${invite.partnerName}`} on={on} onChange={setOn} />
        <a href={siteUrl("/terms")} target="_blank" rel="noreferrer" className="ml-10 w-fit py-1 text-[14px] text-ink3 underline-offset-2 hover:underline">
          Read the full agreement
        </a>
      </div>
      {error && <div className="pt-4"><Banner tone="bad" icon="report">{error}</Banner></div>}
      <div className="mt-auto pt-8">
        <Button full disabled={!on} loading={busy} working="Finishing" onClick={agree}>Agree and finish</Button>
      </div>
    </>
  );
}

/** T7 (you're live), T8 (class poster) and T9 (message to copy). */
function Live({ step, setStep, link, code, name, toast }: { step: Step; setStep: (s: Step) => void; link: string; code: string; name: string; toast: ReturnType<typeof useToast> }) {
  const share = useApi<Share>("/partner/share");
  const ov = useApi<Overview>("/partner/overview");
  const theLink = share.data?.link ?? link;
  const theCode = share.data?.code ?? code;
  const exams = examNames(ov.data?.partner.stages);
  const message = share.data?.message ?? defaultMessage("centre", theLink, exams || undefined);
  const line = `${exams || "Past"}${exams ? " past" : ""} questions, real exam conditions.`;

  const copy = async (what: string, text: string) => {
    toast.show((await copyText(text)) ? `${what} copied` : "Couldn't copy. Press and hold to copy it.");
  };

  if (step === "poster") {
    return (
      <SplitShell logo={false}>
        <SubBar title="Class poster" onBack={() => setStep("live")} />
        <PosterCard link={theLink} code={theCode} name={ov.data?.partner.name ?? name} line={line} />
        <div className="mt-auto pt-8 lg:mt-4 lg:pt-0">
          <Button full onClick={() => printPoster({ link: theLink, code: theCode, name: ov.data?.partner.name ?? name, line }).then((ok) => !ok && toast.show("Allow pop-ups to save the poster"))}>
            Download PDF
          </Button>
        </div>
        {toast.node}
      </SplitShell>
    );
  }

  if (step === "message") {
    return (
      <SplitShell logo={false}>
        <SubBar title="Copy a message" onBack={() => setStep("live")} />
        <p className="rounded-[24px] bg-raised px-6 py-6 text-[18px] leading-relaxed whitespace-pre-line lg:text-[15px]">{message}</p>
        <div className="mt-auto flex flex-col gap-2 pt-8 lg:mt-4 lg:pt-0">
          <ButtonLink href={whatsappUrl(message)} external full>Send on WhatsApp</ButtonLink>
          <Button kind="quiet" full onClick={() => copy("Message", message)}>Copy message</Button>
        </div>
        {toast.node}
      </SplitShell>
    );
  }

  const rows: { glyph: Glyph; label: string; href?: string; onClick?: () => void }[] = [
    { glyph: "share", label: "Send on WhatsApp", href: whatsappUrl(message) },
    { glyph: "grid", label: "Class poster with a QR code", onClick: () => setStep("poster") },
    { glyph: "file", label: "Copy a message", onClick: () => setStep("message") },
  ];

  return (
    <div className="flex min-h-dvh justify-center bg-sky text-navy" style={{ paddingTop: "env(safe-area-inset-top)" }}>
      <div className="flex w-full max-w-[480px] flex-col px-[22px] pt-16 pb-6 lg:max-w-[580px] lg:justify-center lg:px-0 lg:pt-0">
        <h1 className="font-display text-[52px] leading-tight font-extrabold tracking-[-0.03em] lg:text-[36px]">You&apos;re live</h1>
        <p className="pt-2 pb-6 text-[19px] leading-snug lg:pb-5 lg:text-[15px]">Share your link. Students can also type {theCode} when they sign up.</p>
        <CopyLink link={theLink} onSky big onCopy={() => copy("Link", theLink)} />
        <ul className="flex flex-col pt-4">
          {rows.map((r, i) => {
            const body = (
              <>
                <span className="flex h-16 w-16 flex-none items-center justify-center rounded-[16px] bg-white lg:h-10 lg:w-10 lg:rounded-[10px]">
                  <Icon name={r.glyph} size={22} color="#0C2947" />
                </span>
                <span className="flex-1 text-[19px] font-bold lg:text-[15px]">{r.label}</span>
                <Icon name="chevR" size={20} />
              </>
            );
            const cls = "flex w-full items-center gap-4 py-2.5 text-left hover:opacity-80";
            return (
              <li key={r.label} className={i ? "border-t border-navy/70" : ""}>
                {r.href ? <a href={r.href} target="_blank" rel="noreferrer" className={cls}>{body}</a> : <button type="button" onClick={r.onClick} className={cls}>{body}</button>}
              </li>
            );
          })}
        </ul>
        <div className="mt-auto pt-10 lg:mt-0 lg:pt-8">
          <ButtonLink href="/centre" full className="lg:w-auto lg:flex-none">Go to my dashboard</ButtonLink>
        </div>
      </div>
      {toast.node}
    </div>
  );
}

function SubBar({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <div className="flex items-center gap-2 pt-4 pb-5 lg:pt-14">
      <button type="button" onClick={onBack} aria-label="Back" className="-ml-2 flex h-11 w-11 items-center justify-center rounded-xl hover:bg-raised">
        <Icon name="back" size={24} />
      </button>
      <span className="text-[18px] font-bold lg:text-[15px]">{title}</span>
    </div>
  );
}

export default function Page() {
  return (
    <Suspense>
      <InvitePage />
    </Suspense>
  );
}
