"use client";
import { useState } from "react";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Switch } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { Modal } from "./ui";
import type { MeX } from "./types";

/** The student's centre or ambassador: initials on sun, name, area. */
export function PartnerLine({ partner }: { partner: NonNullable<MeX["partner"]> }) {
  return (
    <div className="flex items-center gap-4 py-2">
      <span className="flex h-[68px] w-[68px] flex-none items-center justify-center rounded-full bg-sun text-[18px] font-bold text-navy lg:h-10 lg:w-10 lg:text-[12px]" aria-hidden>{partner.initials}</span>
      <span className="flex min-w-0 flex-col">
        <strong className="text-[19px] font-bold text-ink lg:text-[14px]">{partner.name}</strong>
        {partner.area && <span className="text-[16px] text-ink2 lg:text-[12px]">{partner.area}</span>}
      </span>
    </div>
  );
}

/**
 * "Share my progress" with a centre. Turning it on is immediate; turning it off asks first (I13),
 * because the centre sees "Not sharing scores" straight away.
 */
export function ShareScoresSwitch() {
  const { me: raw, refresh } = useAuth();
  const me = raw as MeX | null;
  const [saving, setSaving] = useState(false);
  const [asking, setAsking] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [local, setLocal] = useState<boolean | null>(null);
  const partner = me?.partner;
  if (!partner || partner.kind !== "centre") return null;
  const on = local ?? !!partner.shareScores;

  async function save(share: boolean) {
    setSaving(true);
    setErr(null);
    try {
      const r = await api<{ shareScores: boolean }>("/me/share-scores", { method: "POST", body: { share } });
      setLocal(r.shareScores);
      await refresh();
    } catch (e) {
      setErr((e as ApiError).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <Switch on={on} saving={saving} label="Share my progress" sub="Scores and topics only" onChange={(v) => (v ? save(true) : setAsking(true))} />
      {err && <p className="text-[14px] font-semibold text-bad-text" role="alert">{err}</p>}
      <Modal open={asking} onClose={() => setAsking(false)} label="Stop sharing">
        <strong className="font-display text-[34px] leading-[1.08] text-ink lg:text-[28px]">Stop sharing with {partner.name}?</strong>
        <p className="text-[17px] leading-relaxed text-ink lg:text-[15px]">They will see &quot;Not sharing scores&quot; straight away. Nothing else changes for you.</p>
        <Button
          full
          onClick={() => {
            setAsking(false);
            void save(false);
          }}
        >
          Stop sharing
        </Button>
        <Button full kind="quiet" onClick={() => setAsking(false)}>Keep sharing</Button>
      </Modal>
    </>
  );
}
