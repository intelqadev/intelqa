"use client";
import { useState } from "react";
import { useApi } from "@/lib/use-api";
import { appUrl } from "@/lib/hosts";
import { Skeleton } from "@/components/ui/kit";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/ui/logo";
import { BackButton, Empty, LoadError, Page } from "@/components/account/ui";

type Week = {
  name: string | null;
  school: string;
  week: number;
  best: { code: string; score: number; rank: number; total: number; moved: number | null } | null;
  xp: number;
  streak: number;
  inviteCode: string | null;
};

const NAVY = "#0C2947";
const W = 1080, H = 1920;

const ordinal = (n: number) => {
  const s = n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th");
  return `${n}${s}`;
};

/** "21 to 27 December" for this Lagos week, Monday to Sunday. */
function weekRange() {
  const lagos = new Date(Date.now() + 3600e3);
  const dow = (lagos.getUTCDay() + 6) % 7;
  const mon = new Date(Date.UTC(lagos.getUTCFullYear(), lagos.getUTCMonth(), lagos.getUTCDate() - dow));
  const sun = new Date(mon.getTime() + 6 * 864e5);
  const month = (d: Date) => d.toLocaleDateString("en-GB", { month: "long", timeZone: "UTC" });
  return mon.getUTCMonth() === sun.getUTCMonth()
    ? `${mon.getUTCDate()} to ${sun.getUTCDate()} ${month(sun)}`
    : `${mon.getUTCDate()} ${month(mon)} to ${sun.getUTCDate()} ${month(sun)}`;
}

function lines(w: Week) {
  return {
    big: w.best ? ordinal(w.best.rank) : w.xp.toLocaleString(),
    under: w.best ? `in ${w.best.code}${w.school ? ` at ${w.school}` : ""}` : "XP this week",
  };
}

/** Draws the card at story size (9:16), the same layout as the preview. */
async function renderCard(w: Week, link: string): Promise<Blob> {
  await document.fonts.ready;
  const family = getComputedStyle(document.body).fontFamily || "sans-serif";
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = NAVY;
  ctx.fillRect(0, 0, W, H);
  const pad = 96;
  const { big, under } = lines(w);
  ctx.fillStyle = "#FFFFFF";
  ctx.textBaseline = "alphabetic";
  ctx.font = `800 88px ${family}`;
  ctx.fillText("Intel", pad, 230);
  const iw = ctx.measureText("Intel").width;
  ctx.fillText("QA", pad + iw, 230);
  ctx.fillStyle = "#FF6945";
  ctx.beginPath();
  ctx.arc(pad + iw + ctx.measureText("QA").width - 30, 210, 10, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#C9D4E0";
  ctx.font = `700 44px ${family}`;
  ctx.fillText(weekRange(), pad, 780);
  ctx.fillStyle = "#FFFFFF";
  ctx.font = `800 300px ${family}`;
  ctx.fillText(big, pad - 10, 1060);
  ctx.font = `700 60px ${family}`;
  ctx.fillText(under, pad, 1180);

  ctx.font = `800 120px ${family}`;
  ctx.fillText(w.xp.toLocaleString(), pad, 1600);
  const x2 = pad + Math.max(ctx.measureText(w.xp.toLocaleString()).width + 80, 420);
  ctx.fillText(String(w.streak), x2, 1600);
  ctx.fillStyle = "#C9D4E0";
  ctx.font = `500 44px ${family}`;
  ctx.fillText("XP", pad, 1665);
  ctx.fillText("day streak", x2, 1665);
  ctx.fillStyle = "rgba(255,255,255,0.25)";
  ctx.fillRect(pad, 1720, W - pad * 2, 3);
  ctx.fillStyle = "#FFFFFF";
  ctx.font = `700 46px ${family}`;
  ctx.fillText(link, pad, 1810);
  return new Promise((res, rej) => c.toBlob((bl) => (bl ? res(bl) : rej(new Error("The image could not be made. Try again."))), "image/png"));
}

/** I4: the weekly card students post to WhatsApp status. */
export default function WeekCard() {
  const { data, error, reload } = useApi<Week>("/me/week");
  const [busy, setBusy] = useState<"share" | "save" | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  if (!data) {
    return (
      <Page width="wide">
        <div className="pt-3 lg:pt-0"><BackButton close /></div>
        {error ? (
          <div className="pt-4"><LoadError title="Your week did not load" message={error.message} onRetry={reload} /></div>
        ) : (
          <Skeleton className="mx-auto mt-4 aspect-[9/16] w-full max-w-[400px] rounded-[32px] lg:mx-0 lg:ml-[167px] lg:w-[250px]" />
        )}
      </Page>
    );
  }
  if (!data.best && !data.xp) {
    return (
      <Page width="narrow">
        <div className="pt-3 lg:pt-0"><BackButton close /></div>
        <Empty glyph="share" title="Nothing to share yet">Practise this week and your card fills in: your rank, XP and streak, ready for your status.</Empty>
      </Page>
    );
  }
  const url = appUrl(data.inviteCode ? `/join/${data.inviteCode}` : "/");
  const link = url.replace(/^https?:\/\//, "").replace(/^www\./, "");
  const { big, under } = lines(data);

  async function go(target: "share" | "save") {
    setBusy(target);
    setMsg(null);
    try {
      const blob = await renderCard(data!, link);
      const file = new File([blob], `intelqa-week-${data!.week}.png`, { type: "image/png" });
      const text = `My IntelQA week. Think you can beat me? ${url}`;
      if (target === "share" && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], text }).catch(() => {});
      } else {
        const href = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = href;
        a.download = file.name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(href), 2000);
        setMsg("Saved. Post it from your gallery.");
      }
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  const card = (
    <div className="mx-auto flex aspect-[9/16] w-full max-w-[400px] flex-col rounded-[32px] p-7 text-white lg:w-[250px] lg:rounded-[22px] lg:p-[18px]" style={{ background: NAVY }} aria-label="Preview of your weekly card">
      <span className="lg:hidden"><Logo size={30} variant="white" /></span>
      <span className="hidden lg:block"><Logo size={18} variant="white" /></span>
      <span className="flex-1" />
      <span className="text-[14px] font-bold text-[#C9D4E0] lg:text-[10px]">{weekRange()}</span>
      <strong className="pt-2 font-display text-[88px] leading-none lg:text-[56px]">{big}</strong>
      <span className="pt-4 text-[21px] font-bold lg:pt-2 lg:text-[14px]">{under}</span>
      <span className="flex-1" />
      <div className="flex gap-10 lg:gap-6">
        <span className="flex flex-col"><strong className="font-display text-[40px] leading-none lg:text-[26px]">{data.xp.toLocaleString()}</strong><span className="text-[15px] text-[#C9D4E0] lg:text-[11px]">XP</span></span>
        <span className="flex flex-col"><strong className="font-display text-[40px] leading-none lg:text-[26px]">{data.streak}</strong><span className="text-[15px] text-[#C9D4E0] lg:text-[11px]">day streak</span></span>
      </div>
      <span className="mt-4 border-t border-white/25 pt-4 text-[15px] font-bold lg:mt-3 lg:pt-3 lg:text-[11px]">{link}</span>
    </div>
  );

  const actions = (
    <div className="flex flex-col gap-3 lg:gap-2">
      <Button full kind="quiet" icon="download" className="lg:order-2" loading={busy === "save"} working="Saving" disabled={!!busy} onClick={() => go("save")}>Save image</Button>
      <Button full className="lg:order-1" loading={busy === "share"} working="Preparing" disabled={!!busy} onClick={() => go("share")}>Share to WhatsApp status</Button>
      {msg && <p className="text-center text-[15px] text-ink2 lg:order-3" role="status">{msg}</p>}
    </div>
  );

  return (
    <Page width="wide">
      <div className="pt-3 lg:pt-0"><BackButton close /></div>
      <div className="flex flex-1 flex-col gap-6 pt-4 lg:grid lg:grid-cols-[minmax(0,1fr)_352px] lg:items-start lg:gap-[42px] lg:pt-0">
        {card}
        <div className="max-lg:mt-auto lg:-mt-14">{actions}</div>
      </div>
    </Page>
  );
}
