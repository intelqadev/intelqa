import { FAQ, LINKS, PREMIUM_NAIRA, naira } from "@/components/site/content";
import { pageMeta } from "@/components/site/meta";
import { Plans } from "@/components/site/plans";
import { SiteShell } from "@/components/site/shell";
import { Accordion, Arrow, BTN, Cta, PageHero, Section, Tile, TileGrid } from "@/components/site/ui";

export const metadata = pageMeta(
  "/pricing",
  "Pricing · IntelQA",
  `IntelQA is free to start. Premium is ${naira(PREMIUM_NAIRA)} per cycle on every path: one payment by card, bank transfer or USSD, and it doesn't renew by itself.`,
);

export default function Pricing() {
  const paying = FAQ.find((g) => g.id === "paying")?.items ?? [];
  return (
    <SiteShell current="/pricing">
      <PageHero
        label="Pricing"
        ghost="Pricing"
        title="Free to start. One fair price for Premium."
        intro={`Premium is ${naira(PREMIUM_NAIRA)} for one cycle on every path. You pay once, and it doesn't renew by itself, so there are no surprise charges.`}
      >
        <a href={LINKS.start} className={BTN.primary}>Start for free <Arrow /></a>
      </PageHero>

      <Section id="plans" title="Pick a plan">
        <Plans />
      </Section>

      <Section id="cycle" label="What a cycle means" title="You pay for the stretch you are studying for">
        <TileGrid>
          <Tile glyph="building" tone="sky" title="University">One semester. Premium lasts until the semester ends.</Tile>
          <Tile glyph="target" tone="mint" title="JAMB (UTME)">Your UTME year, up to the exam.</Tile>
          <Tile glyph="award" tone="sun" title="ICAN and CIPM">One exam diet, for example the May diet.</Tile>
        </TileGrid>
      </Section>

      <Section id="pay" label="How to pay" title="Card, bank transfer or USSD">
        <TileGrid>
          <Tile glyph="lock" title="Through Paystack">Payments go through Paystack. Your card details never reach us.</Tile>
          <Tile glyph="refresh" title="No automatic renewal">When your cycle ends, you go back to the free plan. Pay again only if you want to.</Tile>
          <Tile glyph="download" title="Your downloads stay">Papers you downloaded stay on your phone after Premium ends.</Tile>
        </TileGrid>
      </Section>

      <Section id="always-free" label="Always free" title="What you never pay for">
        <p className="max-w-[760px] text-[18px] leading-relaxed text-ink2">
          The daily challenge, three quick drills a day, the first quiz in each of your courses with its explanations, leaderboards, streaks, badges and friend challenges. We want every student to be able to practise, paid or not.
        </p>
      </Section>

      <Section id="faq" label="Questions about paying" title="Paying, answered">
        <Accordion items={paying} />
      </Section>

      <Cta title="Start free today" body="Upgrade only when you want every paper and every explanation.">
        <a href={LINKS.start} className={BTN.navy}>Start practising</a>
      </Cta>
    </SiteShell>
  );
}
