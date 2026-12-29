import { LINKS } from "@/components/site/content";
import { pageMeta } from "@/components/site/meta";
import { SiteShell } from "@/components/site/shell";
import { Arrow, BTN, Cta, PageHero, Section, Tile, TileGrid } from "@/components/site/ui";

export const metadata = pageMeta(
  "/resources",
  "Learning resources · IntelQA",
  "Explore IntelQA guides, product features, pricing and answers to common questions about exam practice.",
);

const resources = [
  { href: LINKS.how, glyph: "list" as const, title: "How IntelQA works", body: "A practical guide to signing up, choosing a path, sitting papers and learning from results." },
  { href: LINKS.features, glyph: "sparkle" as const, title: "Explore product features", body: "See practice modes, checked explanations, daily challenges, streaks and offline tools." },
  { href: LINKS.pricing, glyph: "gem" as const, title: "Plans and pricing", body: "Compare free practice with Premium and find the options available to you." },
  { href: LINKS.faq, glyph: "info" as const, title: "Frequently asked questions", body: "Answers about practice, accounts, payment, offline use and partnerships." },
];

export default function ResourcesPage() {
  return (
    <SiteShell current="/resources">
      <PageHero
        label="Resources"
        ghost="Learn"
        title="A good place to start"
        intro="Find out how IntelQA works, what you can practise with, and where to get answers before your next study session."
      >
        <a href={LINKS.features} className={BTN.primary}>Explore features <Arrow /></a>
        <a href={LINKS.faq} className={BTN.secondary}>Read the FAQ</a>
      </PageHero>

      <Section label="Guides and answers" title="Explore IntelQA">
        <TileGrid cols={2}>
          {resources.map((item) => (
            <a key={item.href} href={item.href} className="group rounded-[24px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink">
              <Tile glyph={item.glyph} title={item.title}>{item.body}</Tile>
              <span className="flex items-center gap-2 px-6 pb-5 text-[14px] font-bold text-ink2 transition-colors group-hover:text-ink">
                Open resource <Arrow />
              </span>
            </a>
          ))}
        </TileGrid>
      </Section>

      <Cta title="Ready to put your next study session to work?" body="Start with a past question, practise under a CBT clock and review the checked explanation.">
        <a href={LINKS.start} className={BTN.navy}>Start practising <Arrow /></a>
        <a href={LINKS.book} className={BTN.white}>Book a session</a>
      </Cta>
    </SiteShell>
  );
}
