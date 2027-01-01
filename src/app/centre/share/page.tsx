"use client";
import { useApi } from "@/lib/use-api";
import { Skeleton, useToast } from "@/components/ui/kit";
import { Button, ButtonLink } from "@/components/ui/button";
import { OwnerOnly, useCentre } from "@/components/partner/centre";
import { CopyLink, LoadError, PageHead, Panel, PosterCard } from "@/components/partner/bits";
import { printPoster } from "@/components/partner/qr";
import { copyText, defaultMessage, examNames, whatsappUrl } from "@/components/partner/util";
import type { Share } from "@/components/partner/types";

export default function SharePage() {
  return (
    <OwnerOnly>
      <ShareInner />
    </OwnerOnly>
  );
}

/** T17: the link, WhatsApp and a message, how the link is doing, and the class poster. */
function ShareInner() {
  const { overview: o } = useCentre();
  const { data, error, loading, reload } = useApi<Share>("/partner/share");
  const toast = useToast();
  const link = data?.link ?? o.partner.link;
  const code = data?.code ?? o.partner.code;
  const exams = examNames(o.partner.stages);
  const message = data?.message ?? defaultMessage("centre", link, exams || undefined);
  const line = `${exams || "Past"}${exams ? " past" : ""} questions, real exam conditions.`;
  const copy = async (what: string, text: string) => toast.show((await copyText(text)) ? `${what} copied` : "Couldn't copy. Press and hold to copy it.");

  return (
    <>
      <PageHead title="Share link" />
      {error && !data && <LoadError error={error} onRetry={reload} what="your link's numbers" />}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.25fr_1fr] lg:items-start">
        <div className="flex flex-col gap-5">
          <Panel title="Your link">
            <CopyLink link={link} onCopy={() => copy("Link", link)} />
            <p className="text-[13px] text-ink2">Students can also type {code} when they sign up.</p>
            <div className="flex flex-wrap gap-2">
              <ButtonLink href={whatsappUrl(message)} external size="md" icon="share">Send on WhatsApp</ButtonLink>
              <Button size="md" kind="secondary" onClick={() => copy("Message", message)}>Copy a message</Button>
            </div>
          </Panel>
          <Panel title="How it is doing">
            {loading && !data ? (
              <div className="grid grid-cols-3 gap-3">{Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-[72px] rounded-[16px]" />)}</div>
            ) : (
              <div className="grid grid-cols-3 gap-3">
                {[
                  ["Opened", data?.stats?.opened],
                  ["Signed up", data?.stats?.signedUp ?? o.counts.signedUp],
                  ["Paid", data?.stats?.paid ?? o.counts.paying],
                ].map(([label, value]) => (
                  <div key={label as string} className="flex flex-col gap-1 rounded-[16px] bg-raised px-4 py-3.5">
                    <span className="text-[13px] text-ink2">{label}</span>
                    <strong className="font-display text-[26px] leading-tight font-extrabold tabular">{value ?? "–"}</strong>
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </div>
        <div className="flex flex-col gap-3">
          <PosterCard link={link} code={code} name={o.partner.name} wide />
          <Button
            kind="secondary"
            size="md"
            icon="download"
            full
            onClick={() => printPoster({ link, code, name: o.partner.name, line }).then((ok) => !ok && toast.show("Allow pop-ups to save the poster"))}
          >
            Download poster, PDF
          </Button>
        </div>
      </div>
      {toast.node}
    </>
  );
}
