"use client";
import { useState } from "react";
import { Dialog } from "@/components/ui/kit";
import { Button, ButtonLink } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";

/** Link text without the scheme: "intelqa.app/invite/8FQ2-KD7M". */
export const bare = (url: string) => url.replace(/^https?:\/\//, "");

/** K33: the one-time setup link, ready to send on WhatsApp, by email or copied. */
export function SetupLinkDialog({ open, onClose, link, firstName, email, partnerName, emailed }: { open: boolean; onClose: () => void; link: string; firstName: string; email?: string | null; partnerName: string; emailed?: boolean }) {
  const [copied, setCopied] = useState(false);
  const message = `Hi ${firstName}, here is the link to set up ${partnerName} on IntelQA: ${link}`;
  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Copy this link", link);
    }
  }
  return (
    <Dialog open={open} onClose={onClose} label={emailed ? `We emailed ${firstName}` : `Send this to ${firstName}`}>
      <span className="flex h-11 w-11 items-center justify-center rounded-[12px] bg-sky text-navy"><Icon name="share" size={20} /></span>
      <h2 className="font-display text-[26px] leading-tight font-extrabold">{emailed ? `We emailed ${firstName}` : `Send this to ${firstName}`}</h2>
      {emailed ? (
        <p className="text-[15px] text-ink2">The setup link went to {email}. If it doesn&apos;t turn up, send it yourself on WhatsApp.</p>
      ) : (
        email && <p className="text-[15px] text-ink2">We couldn&apos;t email {email}, so send them the link yourself.</p>
      )}
      <div className="flex items-center gap-3 rounded-[14px] bg-raised py-2 pr-2 pl-4">
        <span className="min-w-0 flex-1 truncate text-[15px] font-bold">{bare(link)}</span>
        <button type="button" onClick={copy} className="h-10 rounded-[10px] px-3 text-[14px] font-bold hover:bg-raised2" aria-live="polite">{copied ? "Copied" : "Copy"}</button>
      </div>
      <p className="text-[15px] text-ink2">It works once and runs out after 14 days.</p>
      <div className="flex flex-wrap gap-2">
        <ButtonLink href={`https://wa.me/?text=${encodeURIComponent(message)}`} external size="md" className="h-12">Send on WhatsApp</ButtonLink>
        {email && (
          <ButtonLink href={`mailto:${email}?subject=${encodeURIComponent(`Set up ${partnerName} on IntelQA`)}&body=${encodeURIComponent(message)}`} external kind="secondary" size="md" className="h-12">Email it</ButtonLink>
        )}
        <Button kind="quiet" size="md" className="h-12" onClick={copy}>{copied ? "Copied" : "Copy link"}</Button>
      </div>
    </Dialog>
  );
}
