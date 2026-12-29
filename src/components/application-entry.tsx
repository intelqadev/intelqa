"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAuth } from "@/lib/auth";
import { Splash } from "@/components/gate";

/** Routes signed-in users to their existing application home. */
export function ApplicationEntry() {
  const { status, me } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (status === "signedOut") router.replace("/welcome");
    else if (status === "signedIn") {
      const centre = (me as { centreRole?: unknown } | null)?.centreRole;
      router.replace(centre && !me?.onboarded ? "/centre" : me && !me.onboarded ? "/setup" : "/home");
    }
  }, [status, me, router]);

  return <Splash />;
}
