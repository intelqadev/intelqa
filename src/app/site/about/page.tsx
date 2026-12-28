import { LINKS } from "@/components/site/content";
import { pageMeta } from "@/components/site/meta";
import { SiteShell } from "@/components/site/shell";
import { BTN, Cta, PageHero, Section, Tile, TileGrid } from "@/components/site/ui";

export const metadata = pageMeta(
  "/about",
  "About us · IntelQA",
  "Why IntelQA exists: past questions are scattered, CBT nerves are real, and answers without explanations don't teach. We are fixing that for Nigerian students.",
);

export default function About() {
  return (
    <SiteShell current="/about">
      <PageHero
        label="About us"
        ghost="About"
        title="We help Nigerian students walk into the exam hall ready"
        intro="IntelQA is a practice app for university exams, JAMB, ICAN and CIPM. Real past questions, a real CBT clock, and an explanation for every answer."
      />

      <Section id="story" label="Why we started" title="Past questions shouldn't be this hard to find">
        <div className="grid gap-10 lg:grid-cols-2">
          <div className="flex flex-col gap-5 text-[18px] leading-relaxed text-ink2 lg:text-[19px]" data-reveal="up">
            <p>
              Every student knows past questions are the best way to prepare. Finding them is another story. They sit in WhatsApp groups as blurry photos, in a senior&apos;s folder, or in a pamphlet from the photocopy shop with half the answers wrong.
            </p>
            <p>
              Then there&apos;s the CBT itself. Plenty of students know the work and still panic when the timer starts and the screen looks nothing like what they practised on.
            </p>
            <p>
              And when you do find an answer key, it says &quot;C&quot; and nothing else. You don&apos;t learn why, so the same mistake comes back in the exam.
            </p>
          </div>
          <div className="flex flex-col gap-5 rounded-[32px] bg-sky p-7 text-[18px] leading-relaxed text-navy shadow-[0_40px_80px_-44px_rgba(12,41,71,.55)] lg:p-10" data-reveal="up">
            <strong className="font-display text-[28px] leading-tight tracking-[-0.02em]">So we built the thing we wished we had.</strong>
            <p>One place for real past questions, set out exactly like the exam, on the same clock. Every answer explained in plain words, and checked by a person before you see it.</p>
            <p>It works on the phone you already have, on the data you can afford, and keeps working when the network doesn&apos;t.</p>
          </div>
        </div>
      </Section>

      <Section id="believe" label="What we believe" title="Four things we won't bend on">
        <TileGrid cols={4}>
          <Tile glyph="bulb" tone="sky" title="Checked by a person">No question goes live until a course rep or tutor has checked it and its answer. If one slips through, students can report it and we fix it.</Tile>
          <Tile glyph="board" tone="mint" title="Fair ranks">Three ranked tests to join a board, best recent scores to decide places, and a person checking anything that looks too fast to be real.</Tile>
          <Tile glyph="offline" tone="sun" title="Cheap phones, low data">About 200 KB a paper. Download once, practise offline. No big app to install.</Tile>
          <Tile glyph="gem" tone="coral" title="Free to practise">The daily challenge, daily drills, boards and streaks are free. Premium is one payment that never renews by itself.</Tile>
        </TileGrid>
      </Section>

      <Section id="now" label="Where we are now" title="Starting at the University of Ilorin">
        <ol className="grid gap-4 lg:grid-cols-3" data-reveal="stagger">
          {[
            ["Live", "University of Ilorin", "100-level courses with real past papers, quizzes and course boards."],
            ["Opening", "JAMB (UTME)", "Use of English and your subjects, timed like the real UTME."],
            ["Opening", "ICAN and CIPM", "Papers by level and diet, with tutorial centres on board."],
          ].map(([tag, t, b]) => (
            <li key={t} className="s-tile flex flex-col gap-3 p-7 lg:p-8">
              <span className={`self-start rounded-[8px] px-2.5 py-1 text-[13px] font-bold ${tag === "Live" ? "bg-ok-tint text-ok-text" : "bg-surface text-ink"}`}>{tag}</span>
              <strong className="text-[22px] font-bold">{t}</strong>
              <span className="text-[16px] leading-relaxed text-ink3">{b}</span>
            </li>
          ))}
        </ol>
        <p className="max-w-[760px] pt-8 text-[17px] leading-relaxed text-ink2">
          More schools and exam bodies are next. If yours isn&apos;t open yet, join the waitlist in the app, or tell us your course rep would like to help.
        </p>
      </Section>

      <Cta title="Meet the people behind IntelQA" body="A small team of builders, course reps and tutors.">
        <a href={LINKS.team} className={BTN.navy}>The team</a>
        <a href={LINKS.contact} className={BTN.white}>Contact us</a>
      </Cta>
    </SiteShell>
  );
}
