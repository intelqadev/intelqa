import { LINKS } from "@/components/site/content";
import { GamifiedLearning } from "@/components/site/gamified-learning";
import { LearningDnaAssessment } from "@/components/site/learning-dna-assessment";
import { pageMeta } from "@/components/site/meta";
import { SiteShell } from "@/components/site/shell";
import { Phone, ScreenExplain } from "@/components/site/phone";
import { Arrow, BTN, BoardCard, Cta, PageHero, Section, Stage, Tile, TileGrid } from "@/components/site/ui";
import { BADGES, LEVELS } from "@/shared/game";
import { Icon, type Glyph } from "@/components/ui/icon";

export const metadata = pageMeta(
  "/features",
  "Features · IntelQA",
  "Exam simulation, quick drills, topic practice, daily challenges, checked explanations, flashcards, fair leaderboards, streaks and offline practice, plus gamified XP and levels and a personalised Learning DNA assessment.",
);

const MODES: { glyph: Glyph; title: string; body: string }[] = [
  { glyph: "stopwatch", title: "Exam simulation", body: "The full paper: same number of questions, same time, same marking, minus marks included where the exam has them. The clock keeps running." },
  { glyph: "zap", title: "Quick drill", body: "10 questions in 8 minutes or 20 in 16. Good for a bus ride or the gap between lectures." },
  { glyph: "target", title: "Topic practice", body: "Pick one topic and work through it. You see if you were right after each question, with the reason." },
  { glyph: "refresh", title: "Retry mistakes", body: "Every question you got wrong, in one place, until you get them right." },
  { glyph: "list", title: "Quizzes", body: "Timed sets put together for your course, like CA tests and exam prep." },
  { glyph: "calendar", title: "Daily challenge", body: "10 questions, 8 minutes, the same for everyone in your course. Free every day." },
];

const LEARN: { glyph: Glyph; title: string; body: string }[] = [
  { glyph: "bulb", title: "Explanations checked by a person", body: "Every answer says why it's right and why the others are wrong. A course rep or tutor checks each one before it goes live." },
  { glyph: "chat", title: "Ask", body: "Still confused after reading the explanation? Ask about that exact question and get a clear, patient answer." },
  { glyph: "cards", title: "Flashcards", body: "Cards made from course notes. Mark each Forgot, Hard, Good or Easy and it comes back just before you would forget it." },
  { glyph: "report", title: "Report a problem", body: "Spot a wrong key or a typo? Report it from the question. If a key changes, past results are marked again." },
];

export default function Features() {
  return (
    <SiteShell current="/features">
      <PageHero
        label="Features"
        ghost="Features"
        title="Everything you need before the exam hall"
        intro="Practice that feels like the real thing, explanations you can trust, and reasons to come back tomorrow."
        aside={<Stage><Phone label="An explanation: why isn't it B?"><ScreenExplain /></Phone></Stage>}
      >
        <a href={LINKS.start} className={BTN.primary}>Start practising <Arrow /></a>
        <a href={LINKS.pricing} className={BTN.secondary}>See pricing</a>
      </PageHero>

      <Section id="practice" label="Practice modes" title="Six ways to practise" intro="Exam simulation and quick drills are ranked. The rest are for learning, so take your time.">
        <TileGrid>
          {MODES.map((m) => <Tile key={m.title} glyph={m.glyph} title={m.title}>{m.body}</Tile>)}
        </TileGrid>
      </Section>

      <Section id="learning" label="Learning" title="Know why, not just what" intro="A score tells you how you did. The explanation tells you what to do next.">
        <TileGrid cols={2}>
          {LEARN.map((m) => <Tile key={m.title} glyph={m.glyph} title={m.title}>{m.body}</Tile>)}
        </TileGrid>
      </Section>

      <LearningDnaAssessment startHref={LINKS.start} />
      <GamifiedLearning title="Gamified Learning with Levels" />

      <Section id="motivation" label="Motivation" title="Reasons to come back tomorrow">
        <div className="grid gap-4 lg:grid-cols-2" data-reveal="stagger">
          <div className="s-tile flex flex-col gap-4 p-7 lg:p-9">
            <span className="s-chip flex h-14 w-14 items-center justify-center rounded-[17px] bg-[#ffc2b0] text-navy"><Icon name="flame" size={24} /></span>
            <h3 className="text-[22px] font-bold">Streaks with freezes</h3>
            <p className="text-[16px] leading-relaxed text-ink2">
              Practise every day to grow your streak. Your XP is multiplied by 1.1 from 3 days, 1.25 from 7 days and 1.5 from 30 days. You earn a freeze for every 7 days in a row and can hold two, so one bad day doesn&apos;t wipe out a month.
            </p>
          </div>
          <div className="s-tile flex flex-col gap-4 p-7 lg:p-9">
            <span className="s-chip flex h-14 w-14 items-center justify-center rounded-[17px] bg-sky text-navy"><Icon name="board" size={24} /></span>
            <h3 className="text-[22px] font-bold">Fair leaderboards</h3>
            <p className="text-[16px] leading-relaxed text-ink2">
              You join a course board after 3 ranked tests. Your place comes from your best 5 of your last 10, with recent tests counting more, so one lucky go won&apos;t put anyone on top. Answers that come in too fast to be real are held for a person to check.
            </p>
            <BoardCard className="mt-2" />
          </div>
        </div>

        <div className="grid gap-4 pt-4 lg:grid-cols-2" data-reveal="stagger">
          <div className="s-tile flex flex-col gap-5 p-7 lg:p-9">
            <h3 className="text-[22px] font-bold">Gamified learning and levels</h3>
            <p className="text-[16px] leading-relaxed text-ink2">Every answer earns XP, right answers earn more, and finishing an exam adds a bonus. Ten levels, named the way students talk:</p>
            <ol className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {LEVELS.map((l) => (
                <li key={l.n} className="flex items-center gap-3 rounded-[14px] bg-surface px-4 py-3">
                  <span className="flex h-8 w-8 flex-none items-center justify-center rounded-full bg-sky text-[13px] font-bold text-navy" aria-hidden>{l.n}</span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <strong className="truncate text-[15px] font-bold">{l.name}</strong>
                    <span className="text-[13px] text-ink3">{l.xp.toLocaleString("en-NG")} XP</span>
                  </span>
                </li>
              ))}
            </ol>
          </div>
          <div className="s-tile flex flex-col gap-5 p-7 lg:p-9">
            <h3 className="text-[22px] font-bold">Badges</h3>
            <p className="text-[16px] leading-relaxed text-ink2">Small wins worth noticing.</p>
            <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {BADGES.map((b) => (
                <li key={b.key} className="flex items-center gap-3 rounded-[14px] bg-surface px-4 py-3">
                  <span className="flex h-8 w-8 flex-none items-center justify-center rounded-full bg-sun text-navy"><Icon name={b.glyph} size={16} /></span>
                  <span className="flex min-w-0 flex-col">
                    <strong className="text-[15px] font-bold">{b.name}</strong>
                    <span className="text-[13px] text-ink3">{b.sub}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Section>

      <Section id="offline" label="Offline and data saver" title="Built for slow networks and cheap phones">
          <div className="grid gap-8 rounded-[32px] bg-sky p-7 text-navy md:p-12 lg:grid-cols-3 lg:rounded-[44px] lg:p-20" data-reveal="scale">
            {[
              ["About 200 KB a paper", "Download a course on campus Wi-Fi and practise at home with your data off."],
              ["Sit papers with no network", "Results wait on your phone and sync when you are back online. They earn XP and keep your streak."],
              ["Add it to your home screen", "IntelQA opens like an app from your home screen. Nothing big to install."],
            ].map(([t, b]) => (
              <div key={t} className="flex flex-col gap-2">
                <strong className="text-[28px] leading-[1.05] font-[750] tracking-[-0.035em]">{t}</strong>
                <span className="text-[16px] leading-relaxed">{b}</span>
              </div>
            ))}
          </div>
      </Section>

      <Cta title="Try it on today's daily challenge" body="It's free, it takes 8 minutes, and everyone in your course gets the same 10 questions.">
        <a href={LINKS.start} className={BTN.navy}>Start practising</a>
      </Cta>
    </SiteShell>
  );
}
