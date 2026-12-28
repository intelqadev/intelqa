"use client";
import { useState } from "react";
import { isQueued, queueDownload, type DownloadProgress } from "@/lib/start";
import { Bar, Pill } from "@/components/ui/kit";
import { Button, ButtonLink } from "@/components/ui/button";
import { Choice } from "@/components/ui/form";
import { IconTile, Modal, ModalText, ModalTitle, QuietButton } from "./ui";

export const kb = (bytes: number) => `${Math.max(1, Math.round(bytes / 1024)).toLocaleString()} KB`;

export type DrillFilter = "all" | "weak" | "unseen";

/** D6: two sizes, both preset, and where the questions come from. Starting is one tap. */
export function DrillModal({ open, onClose, onStart, busy, offline }: { open: boolean; onClose: () => void; onStart: (size: 10 | 20, filter: DrillFilter) => void; busy: boolean; offline?: boolean }) {
  const [size, setSize] = useState<10 | 20>(10);
  const [filter, setFilter] = useState<DrillFilter>("all");
  return (
    <Modal open={open} onClose={onClose} label="Quick drill" locked={busy}>
      <ModalTitle>Quick drill</ModalTitle>
      <div className="-mt-1 flex flex-col gap-3">
        <span className="text-[15px] font-bold">How many questions?</span>
        <Choice title="10 questions" sub="8 minutes" chosen={size === 10} onClick={() => setSize(10)} />
        <Choice title="20 questions" sub="16 minutes" chosen={size === 20} onClick={() => setSize(20)} />
      </div>
      {!offline && (
        <div className="flex flex-col gap-3">
          <span className="text-[15px] font-bold">From</span>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Which questions">
            <Pill on={filter === "all"} onClick={() => setFilter("all")}>All topics</Pill>
            <Pill on={filter === "weak"} onClick={() => setFilter("weak")}>Weak topics</Pill>
            <Pill on={filter === "unseen"} onClick={() => setFilter("unseen")}>Unseen</Pill>
          </div>
        </div>
      )}
      <Button full loading={busy} working="Starting" onClick={() => onStart(size, filter)}>Start {size} questions</Button>
    </Modal>
  );
}

/** D13: saving a course paper by paper. Stopping keeps the papers already saved. */
export function SavingModal({ name, progress, totalBytes, onStop }: { name: string; progress: DownloadProgress; totalBytes: number | null; onStop: () => void }) {
  const { papers, current, received, pct } = progress;
  const line = !papers.length
    ? "Getting the paper list."
    : `Paper ${Math.min(current + 1, papers.length)} of ${papers.length}. ${totalBytes ? `${kb(received)} of ${kb(Math.max(totalBytes, received))}` : `${kb(received)} so far`}.`;
  return (
    <Modal open onClose={onStop} label={`Saving ${name}`} locked>
      <ModalTitle>Saving {name}</ModalTitle>
      <p className="-mt-1 text-[17px]" aria-live="polite">{line}</p>
      <div aria-label="Download progress"><Bar pct={pct} height={10} /></div>
      <span className="text-[14px] text-ink3">Text only. Diagrams load the first time you tap them.</span>
      <Button kind="secondary" full onClick={onStop}>Stop, keep what is saved</Button>
    </Modal>
  );
}

/** D14: no network. Offers to save it later instead of a dead end. */
export function NoNetworkModal({ courseId, name, bytes, onClose }: { courseId: string; name: string; bytes: number | null; onClose: () => void }) {
  const [queued, setQueued] = useState(() => isQueued(courseId));
  return (
    <Modal open onClose={onClose} label="No network">
      <IconTile glyph="offline" />
      <ModalTitle>No network right now</ModalTitle>
      <ModalText>
        {queued ? `We will save ${name} as soon as you are back online.` : `We can save ${name} as soon as you are back online.`}
        {bytes ? ` It is about ${kb(bytes)}.` : ""}
      </ModalText>
      <div className="flex flex-col gap-2">
        {queued ? (
          <Button full onClick={onClose}>Done</Button>
        ) : (
          <Button full onClick={() => { queueDownload(courseId); setQueued(true); onClose(); }}>Download when online</Button>
        )}
        {!queued && <QuietButton onClick={onClose}>Cancel</QuietButton>}
      </div>
    </Modal>
  );
}

/** D13 error: the phone ran out of space part way. */
export function PhoneFullModal({ saved, total, need, onRetry, onClose }: { saved: number; total: number; need: number | null; onRetry: () => void; onClose: () => void }) {
  return (
    <Modal open onClose={onClose} label="Your phone is full">
      <IconTile glyph="report" tone="bad" />
      <ModalTitle>Your phone is full</ModalTitle>
      <ModalText>
        We saved {saved} of {total} papers. {need ? `Free up about ${kb(need)}, then carry on.` : "Free up some space, then carry on."}
      </ModalText>
      <div className="flex flex-col gap-2">
        <Button full onClick={onRetry}>Try again</Button>
        <ButtonLink href="/me/downloads" kind="secondary" full>Manage downloads</ButtonLink>
      </div>
    </Modal>
  );
}
