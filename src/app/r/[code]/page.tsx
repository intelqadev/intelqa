"use client";
import { useParams, useRouter } from "next/navigation";
import { useEffect } from "react";
import { setReferral } from "@/lib/referral";
import { SplashScreen } from "@/components/onboarding/shell";

/** A partner's link, /r/CODE: remember the code (first link wins, 30 days), then show Welcome. */
export default function PartnerLink() {
  const { code } = useParams<{ code: string }>();
  const router = useRouter();
  useEffect(() => {
    if (code) setReferral(decodeURIComponent(code));
    router.replace("/welcome");
  }, [code, router]);
  return <SplashScreen />;
}
