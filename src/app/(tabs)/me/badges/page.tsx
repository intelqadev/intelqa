"use client";
import { useAuth } from "@/lib/auth";
import { Skeleton } from "@/components/ui/kit";
import { Page, PageHead } from "@/components/account/ui";
import { BadgeDot } from "@/components/account/badge";

/** I2: earned badges in colour, the rest faded with what they need. */
export default function Badges() {
  const { me } = useAuth();
  const list = (me?.badges ?? []).map((b, i) => ({ ...b, i })).sort((a, b) => Number(b.earned) - Number(a.earned));
  const earned = list.filter((b) => b.earned).length;
  return (
    <Page width="list">
      <PageHead title="Badges" sub={me ? `${earned} of ${list.length} earned` : undefined} />
      <ul className="grid grid-cols-2 gap-x-4 gap-y-7 pt-6 lg:grid-cols-5 lg:gap-x-3 lg:gap-y-6 lg:pt-5">
        {!me && Array.from({ length: 6 }, (_, i) => <li key={i} className="flex justify-center"><Skeleton className="h-[96px] w-[96px] rounded-full" /></li>)}
        {list.map((b) => (
          <li key={b.key} className="flex flex-col items-center gap-1 text-center">
            <span className="lg:hidden"><BadgeDot glyph={b.glyph} earned={b.earned} index={b.i} size={96} /></span>
            <span className="hidden lg:block"><BadgeDot glyph={b.glyph} earned={b.earned} index={b.i} size={73} /></span>
            <strong className="pt-2 text-[17px] font-bold text-ink lg:text-[14px]">{b.name}</strong>
            <span className="text-[15px] text-ink3 lg:text-[12px]">{b.sub}</span>
            {!b.earned && <span className="sr-only">Not earned yet</span>}
          </li>
        ))}
      </ul>
    </Page>
  );
}
