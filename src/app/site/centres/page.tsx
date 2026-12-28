import { LINKS, PARTNER_NAIRA, PREMIUM_NAIRA, naira } from "@/components/site/content";
import { pageMeta } from "@/components/site/meta";
import { SiteShell } from "@/components/site/shell";
import { Arrow, BTN, Cta, PageHero, Section, Stage, Steps, Tile, TileGrid, Ticks } from "@/components/site/ui";

export const metadata = pageMeta(
  "/centres",
  "IntelQA for tutorial centres",
  `Give your students real past questions on a CBT clock, see where they are weak, and earn ${naira(PARTNER_NAIRA)} each time a student you brought pays for Premium.`,
);

function Earn() {
  return (
    <div className="flex w-full max-w-[420px] flex-col gap-3 rounded-[28px] bg-white p-7 text-navy shadow-[0_40px_80px_-40px_rgba(12,41,71,.55)] ring-1 ring-[#dde3ea]">
      <span className="text-[14px] font-bold">Each Premium payment</span>
      <span className="flex items-baseline justify-between border-b border-[#dde3ea] pb-3 text-[17px]">
        Student pays <strong className="text-[20px]">{naira(PREMIUM_NAIRA)}</strong>
      </span>
      <span className="flex items-baseline justify-between text-[17px]">
        Your centre gets <strong className="text-[48px] leading-none font-[750] tracking-[-0.05em]" data-count={PARTNER_NAIRA} data-prefix="₦">{naira(PARTNER_NAIRA)}</strong>
      </span>
      <span className="text-[14px]">Every renewal too. Paid to your bank by Paystack at the time of payment.</span>
    </div>
  );
}

export default function Centres() {
  return (
    <SiteShell current="/centres">
      <PageHero
        label="For tutorial centres"
        ghost="Centres"
        title="Your students practise at home. You see where they are weak."
        intro="ICAN, CIPM, JAMB or university: your students sit real past questions on a CBT clock, and you walk into class knowing what to cover."
        aside={<Stage tilt={-3}><Earn /></Stage>}
      >
        <a href={LINKS.book} className={BTN.primary}>Book a session <Arrow /></a>
        <a href="#how" className={BTN.secondary}>How it works</a>
      </PageHero>

      <Section id="how" label="How it works" title="Set up in one session">
        <Steps
          cols={4}
          items={[
            { title: "We set you up", body: "In a short session we create your centre and connect your bank account for payouts." },
            { title: "Share your link", body: "You get a link and a short code like FINEPOINT to put on your WhatsApp group and notice board." },
            { title: "Students join", body: "They pick their exam and level, and choose whether to share their progress with you." },
            { title: "Teach what's weak", body: "Your dashboard shows weak topics across your class, so you know what to cover next." },
          ]}
        />
      </Section>

      <Section id="see" label="What you get" title="A dashboard made for tutors">
        <TileGrid>
          <Tile glyph="chart" tone="sky" title="Scorecards">Scores, mock results, weak topics and when each student last practised. Only for students who agree to share.</Tile>
          <Tile glyph="layers" tone="mint" title="Grouped by level">See ICAN Foundation, Skills and Professional students apart. Give each tutor the levels they teach.</Tile>
          <Tile glyph="upload" tone="sun" title="Your notes, as flashcards">Upload your notes for a paper. We turn them into flashcards, and a person checks them before students see them.</Tile>
          <Tile glyph="target" tone="coral" title="What to cover next">The topic most of your students are getting wrong, at the top of the page.</Tile>
          <Tile glyph="users" title="Your staff">Invite tutors to the dashboard. Only the owner sees earnings and bank details.</Tile>
          <Tile glyph="share" title="How your link is doing">How many students opened it, signed up and paid.</Tile>
        </TileGrid>
      </Section>

      <Section id="earn" label="What you earn" title={`${naira(PARTNER_NAIRA)} for every paying student, every time`}>
        <div className="grid gap-8 lg:grid-cols-2">
          <Ticks
            items={[
              `${naira(PARTNER_NAIRA)} each time a student you brought pays for Premium, on every renewal.`,
              "Paystack splits the payment and sends your share to your bank. Nothing to claim, no invoices.",
              "The student pays the same price whether they came through you or not.",
              "Discounts from IntelQA never reduce your share.",
            ]}
          />
          <div className="s-tile flex flex-col gap-3 p-7 lg:p-9" data-reveal="up">
            <h3 className="text-[20px] font-bold">What you never see</h3>
            <p className="text-[16px] leading-relaxed text-ink2">
              Students&apos; email addresses, phone numbers, passwords or payments. Students who don&apos;t share show their name and whether they have Premium, nothing more. Anyone can switch sharing off at any time.
            </p>
          </div>
        </div>
      </Section>

      <Cta title="See it with your own centre in mind" body="Book a session and we will show you the dashboard and answer your questions.">
        <a href={LINKS.book} className={BTN.navy}>Book a session</a>
      </Cta>
    </SiteShell>
  );
}
