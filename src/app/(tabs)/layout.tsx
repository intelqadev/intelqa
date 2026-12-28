"use client";
import { Suspense, type ReactNode } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { Gate } from "@/components/gate";
import { TabBar } from "@/components/ui/kit";
import { ProfileNav } from "@/components/practice/ui";

/**
 * Home, Practise, Ranks and Me. Phones get the bottom tab bar and a phone-width column; desktop
 * gets the top bar (XP, bell, initials) and a wide page that each screen splits into columns.
 */
export default function TabsLayout({ children }: { children: ReactNode }) {
  return (
    <Gate>
      <div className="flex min-h-dvh flex-col bg-bg">
        <ProfileNav />
        <div className="mx-auto flex w-full max-w-[560px] min-w-0 flex-1 flex-col lg:max-w-[1104px] lg:px-12 lg:pt-10 lg:pb-16" style={{ paddingTop: "env(safe-area-inset-top)" }}>
          <div className="flex flex-1 flex-col">{children}</div>
        </div>
        <Suspense fallback={<TabBar />}>
          <PhoneTabs />
        </Suspense>
      </div>
    </Gate>
  );
}

/** Start screens (exam, topic picker, quiz, today's challenge, add or remove) are full-screen steps on phones. */
function PhoneTabs() {
  const path = usePathname();
  const view = useSearchParams().get("view");
  const step = /^\/(quiz|daily|practise\/courses)/.test(path) || (path === "/course" && !!view);
  return step ? null : <TabBar />;
}
