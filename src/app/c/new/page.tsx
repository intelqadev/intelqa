"use client";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { appUrl } from "@/lib/hosts";
import { Gate } from "@/components/gate";
import { Skeleton, fmtClock } from "@/components/ui/kit";
import { Button, ButtonLink } from "@/components/ui/button";
import { AppTop, BackButton, Empty } from "@/components/account/ui";
import { Coral, NAVY_BTN } from "@/components/account/coral";

type Made = { code: string; expiresAt: string; best: { score: number; maxScore: number; timeTakenSec: number } };
type Public = { course: { code: string }; paper: { session: string; examType: string } };

/** "27:48", or "1:02:10" for long papers, without a leading zero on the minutes. */
const clock = (sec: number) => fmtClock(sec).replace(/^0(\d)/, "$1");

/** H9: makes a link carrying your best score on a paper. Open with ?paper=ID (from a result). */
function NewChallenge() {
  const paperId = useSearchParams().get("paper");
  const [made, setMade] = useState<(Made & { about: Public | null }) | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!paperId) return;
    let gone = false;
    (async () => {
      try {
        const m = await api<Made>("/challenges", { method: "POST", body: { paperId } });
        const about = await api<Public>(`/public/challenges/${m.code}`).catch(() => null);
        if (!gone) setMade({ ...m, about });
      } catch (e) {
        if (!gone) setError(e as ApiError);
      }
    })();
    return () => {
      gone = true;
    };
  }, [paperId]);

  if (!paperId || error) {
    return (
      <div className="flex min-h-dvh flex-col bg-bg" style={{ paddingTop: "env(safe-area-inset-top)" }}>
        <AppTop />
        <div className="mx-auto flex w-full max-w-[480px] flex-1 flex-col px-6 pt-3 pb-5 lg:max-w-[550px] lg:flex-none lg:px-0 lg:pt-10">
          <BackButton />
          <Empty
            glyph={error && error.status !== 409 ? "report" : "users"}
            tone={error && error.status !== 409 ? "bad" : "coral"}
            title={error && error.status !== 409 ? "The link was not made" : "Sit a paper first"}
            action={<ButtonLink href="/practise" full className="lg:w-[200px] lg:flex-none">Choose a paper</ButtonLink>}
          >
            {error && error.status !== 409 ? error.message : "Your friend gets the same paper and your score to beat. Finish a paper, then challenge them from your result."}
          </Empty>
        </div>
      </div>
    );
  }

  const url = made ? appUrl(`/c/${made.code}`) : "";
  const shown = url.replace(/^https?:\/\//, "").replace(/^www\./, "");
  const paper = made?.about ? `${made.about.course.code}, ${made.about.paper.session} ${made.about.paper.examType.toLowerCase()}` : null;
  return (
    <Coral label="Challenge a friend">
      <div className="lg:mx-auto lg:w-[580px]">
        <BackButton />
        <div className="flex flex-1 flex-col pt-8 lg:pt-6">
          <span className="text-[16px] font-bold lg:text-[11px]">Your score to beat</span>
          {made ? (
            <strong className="pt-2 font-display text-[52px] leading-[1.05] lg:text-[34px]">
              {made.best.score} of {made.best.maxScore} in {clock(made.best.timeTakenSec)}
            </strong>
          ) : (
            <Skeleton className="mt-3 h-14 w-4/5 rounded-[14px] !bg-white/30" />
          )}
          <p className="pt-4 text-[19px] leading-snug lg:pt-3 lg:text-[14px]">
            {paper ? `${paper}. ` : ""}They sit the same paper. The link lasts 7 days.
          </p>
        </div>
      </div>
      <div className="flex flex-col gap-4 pt-10 max-lg:mt-auto lg:mx-auto lg:w-[580px] lg:pt-6">
        <div className="flex h-[76px] items-center gap-3 rounded-[18px] border-2 border-navy px-5 lg:h-[46px] lg:rounded-[14px] lg:px-3">
          <span className="min-w-0 flex-1 truncate text-[19px] font-bold lg:text-[13px]">{made ? shown : "Making your link"}</span>
          <button
            type="button"
            disabled={!made}
            className="min-h-11 flex-none px-1 text-[17px] font-bold lg:text-[11px]"
            onClick={async () => {
              await navigator.clipboard.writeText(url).catch(() => {});
              setCopied(true);
            }}
          >
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
        <Button
          full
          className={NAVY_BTN}
          disabled={!made}
          onClick={() => {
            const text = `Beat my ${made!.best.score} of ${made!.best.maxScore}${paper ? ` on ${paper}` : ""}. ${url}`;
            window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank");
          }}
        >
          Send on WhatsApp
        </Button>
      </div>
    </Coral>
  );
}

export default function Page() {
  return (
    <Gate>
      <Suspense>
        <NewChallenge />
      </Suspense>
    </Gate>
  );
}
