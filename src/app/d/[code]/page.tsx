"use client";
import { useParams, useRouter } from "next/navigation";
import { useEffect, Suspense } from "react";
import { setDiscount } from "@/lib/referral";
import { SplashScreen } from "@/components/onboarding/shell";

/** An admin's discount link, /d/CODE: remember it for the Premium page, then show Welcome. */
function DiscountLink() {
  const { code } = useParams<{ code: string }>();
  const router = useRouter();
  useEffect(() => {
    if (code) setDiscount(decodeURIComponent(code));
    router.replace("/welcome");
  }, [code, router]);
  return <SplashScreen />;
}

export default function Page() {
  return (
    <Suspense>
      <DiscountLink />
    </Suspense>
  );
}
