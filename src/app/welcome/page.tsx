"use client";
import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import {
  clearDiscount,
  clearReferral,
  discountOffer,
  getDiscount,
  getReferral,
  rememberDiscount,
  rememberPartner,
  type PublicDiscount,
  type PublicPartner,
} from "@/lib/referral";
import { ApplicationEntry } from "@/components/application-entry";
import { Landing, type LandingPartner } from "@/components/onboarding/landing";
import { APP_LINKS } from "@/components/onboarding/site-links";
import { Icon } from "@/components/ui/icon";

function toStrip(p: PublicPartner | undefined | null): LandingPartner | null {
  if (!p || !p.live || p.paused) return null;
  return { kind: p.kind, name: p.name, initials: p.initials, area: p.area, stage: p.stage };
}

/**
 * The app's own welcome (A2), with a partner strip when the student came from a centre's link (A3)
 * or an ambassador's (A4), and a line about the offer when they came from a discount link.
 */
export default function Welcome() {
  const { status } = useAuth();
  const [partner, setPartner] = useState<LandingPartner | null>(null);
  const [discount, setDiscountInfo] = useState<PublicDiscount | null>(null);

  useEffect(() => {
    let off = false;
    const ref = getReferral();
    if (ref) {
      // Show what we saw last time straight away, then check it is still right.
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reading localStorage after mount
      setPartner(toStrip(ref.info));
      api<PublicPartner>(`/public/partner/${encodeURIComponent(ref.code)}`)
        .then((p) => {
          if (off) return;
          rememberPartner(p);
          setPartner(toStrip(p));
        })
        .catch((e: ApiError) => {
          // A code nobody uses: forget it so it can't block a real link later.
          if (e.status === 404) {
            clearReferral();
            if (!off) setPartner(null);
          }
        });
    }
    const d = getDiscount();
    if (d) {
      if (d.info?.valid) setDiscountInfo(d.info);
      api<PublicDiscount>(`/public/discount/${encodeURIComponent(d.code)}`)
        .then((info) => {
          if (off) return;
          if (!info.valid) {
            clearDiscount();
            setDiscountInfo(null);
            return;
          }
          rememberDiscount(info);
          setDiscountInfo(info);
        })
        .catch((e: ApiError) => {
          if (e.status === 404) {
            clearDiscount();
            if (!off) setDiscountInfo(null);
          }
        });
    }
    return () => {
      off = true;
    };
  }, []);

  const notice = discount ? (
    <div className="inline-flex items-center gap-3 rounded-full bg-ok-tint py-2.5 pr-5 pl-4 text-ink">
      <Icon name="tag" size={20} className="flex-none text-ok-text" />
      <span className="text-[15px] leading-snug">
        <strong className="font-bold">{discount.label}:</strong> {discountOffer(discount)} Premium
        {discount.endsAt ? `, until ${new Date(discount.endsAt).toLocaleDateString("en-NG", { day: "numeric", month: "long" })}` : ""}.
      </span>
    </div>
  ) : null;

  // Signed in already: send them to their app home (the same choice the app's entry route makes).
  if (status === "signedIn") return <ApplicationEntry />;
  return <Landing links={APP_LINKS} partner={partner} notice={notice} />;
}
