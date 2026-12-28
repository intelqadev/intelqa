"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { nextIsPartner, takeNext } from "@/lib/next-url";
import { odb } from "@/lib/offline";
import { AuthForm } from "@/components/auth-form";
import { Icon } from "@/components/ui/icon";

/** A12: the session ran out (not a sign-out they chose). Says what is waiting on this phone. */
function SessionEnded() {
  const [waiting, setWaiting] = useState<number | null>(null);
  const [where, setWhere] = useState("phone");
  useEffect(() => {
    odb()
      .offlineAttempts.filter((a) => !a.synced && !!a.submittedAt)
      .count()
      .then((n) => {
        if (window.matchMedia("(min-width: 1024px)").matches) setWhere("computer");
        setWaiting(n);
      })
      .catch(() => setWaiting(0));
  }, []);
  return (
    <div className="flex items-start gap-3 rounded-[16px] bg-sky px-4 py-4 text-navy" role="status">
      <Icon name="offline" size={22} className="mt-0.5" />
      <span className="flex flex-col gap-0.5">
        <strong className="text-[17px] font-bold">Sign in again to keep going</strong>
        <span className="text-[15px] leading-snug">
          {waiting
            ? `${waiting} offline result${waiting === 1 ? " is" : "s are"} saved on this ${where}. They will send after you sign in.`
            : "It has been a while, so we signed you out to keep your account safe."}
        </span>
      </span>
    </div>
  );
}

/** Student sign-in (A5–A9, A12): email first; a password for returning accounts, a code for new ones. */
export default function SignIn() {
  const { status, me, expired } = useAuth();
  const router = useRouter();

  useEffect(() => {
    // Accounts without a password are held by PasswordGate until they set one.
    if (status === "signedIn" && me && me.passwordSet !== false) router.replace(!me.onboarded && !nextIsPartner() ? "/setup" : takeNext(me.role !== "student" ? "/admin" : "/home"));
  }, [status, me, router]);

  return <AuthForm onBack={() => router.push("/welcome")} banner={expired ? <SessionEnded /> : undefined} resume={expired} />;
}
