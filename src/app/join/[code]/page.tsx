"use client";
import { useParams, useRouter } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { rememberInvite } from "@/lib/invite";
import { initials } from "@/components/ui/kit";
import { Button } from "@/components/ui/button";
import { Coral, NAVY_BTN } from "@/components/account/coral";

type Friend = { name: string; firstName?: string | null; department: string | null; level: number | null; institution?: string | null };

/** H13: a friend's invite link. Remembers the code so setup makes you friends both ways. */
function Join() {
  const { code } = useParams<{ code: string }>();
  const { status, me } = useAuth();
  const router = useRouter();
  const [friend, setFriend] = useState<Friend | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!code) return;
    rememberInvite(code);
    // Optional: who sent it. Without it the page still works, just without the name.
    fetch(`/api/public/friend/${encodeURIComponent(code)}`)
      .then(async (r) => (r.ok ? setFriend(await r.json()) : null))
      .catch(() => {});
  }, [code]);

  const name = friend?.name ?? null;
  const short = friend?.firstName ?? name?.split(/\s+/)[0] ?? null;
  const detail = friend ? [friend.department, friend.level ? `level ${friend.level}` : null].filter(Boolean).join(", ") : null;

  async function join() {
    if (status !== "signedIn") return router.push("/welcome");
    if (!me?.onboarded) return router.push("/setup");
    setBusy(true);
    setErr(null);
    try {
      await api("/me/friends", { method: "POST", body: { inviteCode: code } });
      try {
        localStorage.setItem("iq-ranks-tab", "friends");
      } catch {}
      router.replace("/ranks");
    } catch (e) {
      setErr((e as ApiError).message);
      setBusy(false);
    }
  }

  return (
    <Coral label="Friend invite">
      <div className="flex flex-1 flex-col pt-12 lg:mx-auto lg:w-[580px] lg:flex-none lg:pt-0">
        <span className="text-[19px] font-bold lg:text-[13px]">{name ? `${name} invited you` : "A friend invited you"}</span>
        <h1 className="pt-3 font-display text-[52px] leading-[1.02] lg:text-[34px]">Practise together on IntelQA</h1>
        <p className="pt-5 text-[19px] leading-snug lg:pt-3 lg:text-[15px]">Join and you will see each other on the friends board. Real past questions, real exam conditions.</p>
        {name && (
          <div className="flex items-center gap-4 pt-8 max-lg:mt-auto lg:gap-3 lg:pt-6">
            <span className="flex h-[68px] w-[68px] flex-none items-center justify-center rounded-full bg-white text-[18px] font-bold text-navy lg:h-10 lg:w-10 lg:text-[12px]" aria-hidden>{initials(name)}</span>
            <span className="flex min-w-0 flex-col">
              <strong className="text-[19px] font-bold lg:text-[14px]">{name}</strong>
              {detail && <span className="text-[16px] lg:text-[12px]">{detail}</span>}
            </span>
          </div>
        )}
        {err && <p className="pt-4 text-[16px] font-bold" role="alert">{err}</p>}
      </div>
      <div className="pt-6 lg:mx-auto lg:w-[580px] lg:pt-8">
        <Button full className={NAVY_BTN} loading={busy} working="Joining" onClick={join}>{short ? `Join ${short}` : "Join"}</Button>
      </div>
    </Coral>
  );
}

export default function Page() {
  return (
    <Suspense>
      <Join />
    </Suspense>
  );
}
