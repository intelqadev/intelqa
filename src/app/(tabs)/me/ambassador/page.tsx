"use client";
import Link from "next/link";
import { useState } from "react";
import { useApi } from "@/lib/use-api";
import { AppBar, Banner, EmptyState, Sheet, Skeleton, Tag, useToast } from "@/components/ui/kit";
import { Button, ButtonLink } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { CopyLink, Initials, LoadError, MiniStat } from "@/components/partner/bits";
import { printPoster } from "@/components/partner/qr";
import { copyText, dayMonth, defaultMessage, naira, whatsappUrl } from "@/components/partner/util";
import type { AmbassadorStudents, Overview, Share } from "@/components/partner/types";

const SUPPORT = "mailto:support@intelqa.app?subject=Ambassador";

/**
 * M5 the ambassador's page under Me (with M6 the share sheet), M8 when the partnership is paused,
 * and the "nobody yet" state. Ambassadors see first names and paid or not, never scores.
 */
export default function Ambassador() {
  const ov = useApi<Overview>("/partner/overview");
  const people = useApi<AmbassadorStudents>("/partner/students");
  const [sharing, setSharing] = useState(false);
  const toast = useToast();

  const bar = <AppBar title="Ambassador" />;

  if (ov.loading && !ov.data) {
    return (
      <>
        {bar}
        <div className="flex flex-col gap-4 px-5 pb-8" aria-busy>
          <Skeleton className="h-[230px] rounded-[24px]" />
          <Skeleton className="h-14 rounded-[16px]" />
          <div className="grid grid-cols-3 gap-2.5">{Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-[76px] rounded-[16px]" />)}</div>
          <Skeleton className="h-6 w-32" />
          {Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-12 w-full" />)}
        </div>
      </>
    );
  }

  if (!ov.data || ov.data.partner.kind !== "ambassador") {
    const notOne = ov.data || ov.error?.status === 403 || ov.error?.status === 404;
    return (
      <>
        {bar}
        <div className="flex flex-col gap-5 px-5 pb-8">
          {notOne ? (
            <EmptyState glyph="userPlus" title="You're not an ambassador">
              Ambassadors bring classmates to IntelQA and earn on every payment. IntelQA sends a setup link when they invite you.
            </EmptyState>
          ) : (
            <LoadError error={ov.error} onRetry={ov.reload} what="your ambassador page" />
          )}
        </div>
      </>
    );
  }

  const o = ov.data;
  const c = o.counts;
  const code = o.partner.code;
  const link = o.partner.link;
  const cycle = o.partner.cycleWord ?? "semester";
  const list = people.data?.students ?? [];
  const paused = o.partner.status === "paused";

  const stats = (
    <div className="grid grid-cols-3 gap-2.5">
      <MiniStat value={c.signedUp} label="signed up" />
      <MiniStat value={c.paying} label="paid" />
      <MiniStat value={naira(c.earnedAllTime)} label="all time" />
    </div>
  );

  // M8
  if (paused) {
    return (
      <>
        {bar}
        <div className="flex flex-1 flex-col gap-5 px-5 pb-6">
          <Banner tone="warn" icon="report" title="Your partnership is paused">
            {o.partner.pausedReason ? `${o.partner.pausedReason} ` : ""}Your link no longer adds new people. People you already brought carry on as normal. Write to us if this is a mistake.
          </Banner>
          {stats}
          <div className="mt-auto pt-8 lg:mt-2 lg:pt-0">
            <ButtonLink href={SUPPORT} external kind="secondary" full className="lg:w-auto lg:flex-none">Message IntelQA</ButtonLink>
          </div>
        </div>
      </>
    );
  }

  const sheet = <ShareSheet open={sharing} onClose={() => setSharing(false)} o={o} toast={toast} />;

  // Nobody yet (M5 empty)
  if (c.signedUp === 0 && people.data && list.length === 0) {
    return (
      <>
        <AppBar />
        <div className="flex flex-1 flex-col px-5 pb-6">
          <h1 className="font-display text-[36px] leading-tight font-extrabold tracking-[-0.02em]">Ambassador</h1>
          <div className="flex flex-1 flex-col justify-center gap-3 py-10">
            <span className="flex h-16 w-16 items-center justify-center rounded-[16px] bg-sky text-navy">
              <Icon name="share" size={24} color="#0C2947" />
            </span>
            <h2 className="font-display text-[30px] leading-tight font-extrabold">Nobody has joined yet</h2>
            <p className="text-[17px] leading-snug">Send your link to one group chat today. People can also type {code}.</p>
          </div>
          <Button full onClick={() => setSharing(true)} className="lg:w-auto lg:flex-none">Share my link</Button>
        </div>
        {sheet}
        {toast.node}
      </>
    );
  }

  return (
    <>
      {bar}
      <div className="flex flex-col gap-6 px-5 pb-8 lg:grid lg:grid-cols-[1.1fr_1fr] lg:items-start lg:gap-10">
        <div className="flex flex-col gap-4">
          <section className="flex flex-col gap-1 rounded-[24px] bg-sky p-6 text-navy lg:p-5">
            <span className="text-[15px] font-bold lg:text-[12px]">Earned this {cycle}</span>
            <strong className="font-display text-[48px] leading-tight font-extrabold tracking-[-0.03em] tabular lg:text-[36px]">{naira(c.earnedThisCycle)}</strong>
            <span className="text-[18px] lg:text-[15px]">
              {c.paying} of your {c.signedUp} {c.signedUp === 1 ? "person has" : "people have"} paid.
            </span>
            <div className="pt-4">
              <Button full icon="share" onClick={() => setSharing(true)} className="lg:w-auto lg:flex-none">Share my link</Button>
            </div>
          </section>
          <CopyLink link={link} onCopy={async () => toast.show((await copyText(link)) ? "Link copied" : "Couldn't copy. Press and hold to copy it.")} />
          {stats}
        </div>

        <div className="flex flex-col gap-2">
          <h2 className="font-display text-[22px] font-extrabold lg:text-[18px]">Your people</h2>
          {people.loading && !people.data ? (
            Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-12 w-full" />)
          ) : !people.data ? (
            <LoadError error={people.error} onRetry={people.reload} what="your people" />
          ) : (
            <ul className="flex flex-col">
              {list.map((p, i) => (
                <li key={p.id} className={`flex items-center gap-4 py-3 lg:py-2.5 ${i ? "border-t border-line" : ""}`}>
                  <Initials text={p.firstName.slice(0, 1).toUpperCase()} size={48} />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <strong className="truncate text-[18px] lg:text-[15px]">{p.firstName}</strong>
                    <span className="text-[15px] text-ink2 lg:text-[12px]">Joined {dayMonth(p.joinedAt)}</span>
                  </span>
                  {p.paid ? <Tag tone="ok">Paid</Tag> : <Tag tone="grey">Not yet</Tag>}
                </li>
              ))}
            </ul>
          )}
          <Link href="/me/ambassador/notes" className="-mx-2 mt-4 flex items-center gap-4 rounded-[16px] px-2 py-2 hover:bg-raised">
            <span className="flex h-16 w-16 flex-none items-center justify-center rounded-[16px] bg-raised lg:h-10 lg:w-10 lg:rounded-[10px]">
              <Icon name="cards" size={22} />
            </span>
            <span className="flex min-w-0 flex-1 flex-col">
              <strong className="text-[18px] lg:text-[15px]">Upload notes</strong>
              <span className="text-[15px] text-ink2 lg:text-[12px]">They become flashcards for your course</span>
            </span>
            <Icon name="chevR" size={20} />
          </Link>
        </div>
      </div>
      {sheet}
      {toast.node}
    </>
  );
}

/** M6: link, WhatsApp, a message to copy, and the poster. */
function ShareSheet({ open, onClose, o, toast }: { open: boolean; onClose: () => void; o: Overview; toast: ReturnType<typeof useToast> }) {
  const share = useApi<Share>(open ? "/partner/share" : null);
  const link = share.data?.link ?? o.partner.link;
  const code = share.data?.code ?? o.partner.code;
  const message = share.data?.message ?? defaultMessage("ambassador", link);
  const copy = async (what: string, text: string) => toast.show((await copyText(text)) ? `${what} copied` : "Couldn't copy. Press and hold to copy it.");

  return (
    <Sheet open={open} onClose={onClose} label="Share your link">
      <h2 className="font-display text-[32px] leading-tight font-extrabold tracking-[-0.02em]">Share your link</h2>
      <CopyLink link={link} onCopy={() => copy("Link", link)} />
      <p className="text-[17px] leading-snug">They can also type {code} when they sign up.</p>
      <div className="flex flex-col gap-3">
        <ButtonLink href={whatsappUrl(message)} external full>Send on WhatsApp</ButtonLink>
        <Button kind="secondary" full onClick={() => copy("Message", message)}>Copy a message</Button>
        <Button
          kind="quiet"
          full
          onClick={() =>
            printPoster({ link, code, name: o.me.name ?? o.partner.name, line: "Past questions, real exam conditions." }).then((ok) => !ok && toast.show("Allow pop-ups to save the poster"))
          }
        >
          Save a poster with a QR code
        </Button>
      </div>
    </Sheet>
  );
}
