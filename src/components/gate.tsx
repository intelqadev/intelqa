"use client";
import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { useAuth } from "@/lib/auth";
import { setNext } from "@/lib/next-url";
import { Icon } from "./ui/icon";
import { AuthShell, Heading, SplashScreen, SUPPORT_EMAIL } from "./onboarding/shell";
import { EmptyState } from "./ui/kit";
import { Button, ButtonLink } from "./ui/button";

/** A1: shown while the app shell loads. */
export function Splash() {
  return <SplashScreen />;
}

/** A13: a suspended account, with the reason and the reference to quote to support. */
function Suspended({ message, onSignOut }: { message: string; onSignOut: () => void }) {
  const ref = message.match(/\[ref:([A-Z0-9-]+)\]/)?.[1] ?? null;
  const reason = message.replace(/\[ref:[^\]]*\]/, "").replace(/^This account is suspended\.?\s*/i, "").trim();
  const mail = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(`Suspended account${ref ? ` ${ref}` : ""}`)}`;
  return (
    <AuthShell
      top={<span />}
      actions={
        <>
          <ButtonLink href={mail} external full>Email support</ButtonLink>
          <Button kind="quiet" full onClick={onSignOut}>Sign out</Button>
        </>
      }
    >
      <span className="mt-4 flex h-14 w-14 items-center justify-center rounded-[16px] bg-bad-tint text-ink">
        <Icon name="report" size={24} />
      </span>
      <Heading title="This account is suspended" className="pb-4" />
      <div className="flex flex-col gap-5 text-[18px] leading-snug text-ink lg:text-[16px]">
        {reason && <p>Reason: {reason.replace(/^reason:\s*/i, "")}</p>}
        <p>If you think this is a mistake, write to us. A person will reply within 3 days.</p>
        {ref && (
          <div className="flex items-center justify-between rounded-[14px] bg-raised px-4 py-4">
            <span className="text-[15px] text-ink3">Reference</span>
            <strong className="text-[17px] font-bold tracking-wide">{ref}</strong>
          </div>
        )}
      </div>
    </AuthShell>
  );
}

/**
 * Wraps signed-in screens. Signed-out students go to Welcome; students who haven't
 * finished setup go to Setup; admin pages need an admin role.
 */
export function Gate({ children, need = "student" }: { children: ReactNode; need?: "student" | "admin" | "super" | "any" }) {
  const { status, me, suspended, signOut, expired } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (status === "signedOut") {
      if (need === "admin" || need === "super") {
        setNext(window.location.pathname + window.location.search);
        router.replace("/admin/sign-in");
      } else if (expired) {
        setNext(window.location.pathname + window.location.search);
        router.replace("/sign-in");
      } else router.replace("/welcome");
    }
    else if (status === "signedIn" && me && !me.onboarded && need === "student") router.replace("/setup");
  }, [status, me, need, router, expired]);

  // A13
  if (suspended) return <Suspended message={suspended} onSignOut={signOut} />;
  if (status !== "signedIn" || !me) return need === "student" ? <Splash /> : null;
  if (need === "student" && !me.onboarded) return <Splash />;
  // G07 (super-only pages) and the student-in-admin case
  if ((need === "admin" && me.role === "student") || (need === "super" && me.role !== "super_admin")) {
    const sup = need === "super";
    return (
      <div className="flex min-h-[70dvh] items-center justify-center p-6">
        <div className="flex max-w-md flex-col items-center gap-2">
          <EmptyState glyph="lock" title={sup ? "Only super admins can see this" : "Admins only"}>
            {sup
              ? "This is limited to the core team. If you've spotted something unfair, send it to a super admin and it'll be looked at today."
              : "This area is for course reps, tutors and the core team. Ask a super admin to invite you."}
          </EmptyState>
          <div className="flex gap-2.5">
            {sup ? (
              <>
                <ButtonLink href="/admin" kind="outline" size="md">Back to dashboard</ButtonLink>
                <ButtonLink href="mailto:support@intelqa.app?subject=For%20a%20super%20admin" size="md" icon="mail">Message a super admin</ButtonLink>
              </>
            ) : (
              <>
                <ButtonLink href="/home" kind="outline" size="md">Go to the app</ButtonLink>
                <Button size="md" kind="ghost" onClick={signOut}>Sign out</Button>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }
  return <>{children}</>;
}
