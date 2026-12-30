import { FAQ, LINKS } from "@/components/site/content";
import { Bento, HomeHero, Marquee, Partners, Paths, Statement, Story } from "@/components/site/home";
import { GamifiedLearning } from "@/components/site/gamified-learning";
import { LearningDnaAssessment } from "@/components/site/learning-dna-assessment";
import { pageMeta } from "@/components/site/meta";
import { Plans } from "@/components/site/plans";
import { SiteShell } from "@/components/site/shell";
import { Accordion, Arrow, BTN, Cta, LINK, Label, Section, Steps, Words, Wrap } from "@/components/site/ui";

export const metadata = pageMeta(
  "/",
  "IntelQA: past questions, real exam conditions",
  "Practise real past questions for university exams, JAMB (UTME), ICAN and CIPM on a CBT clock, with every answer explained and checked by a person. Works with no data.",
);

export default function Home() {
  const faqs = [FAQ[0].items[1], FAQ[1].items[0], FAQ[2].items[0], FAQ[0].items[3]];
  return (
    <SiteShell current="/" loader>
      <HomeHero />
      <Marquee />
      <Statement />
      <Bento />
      <Story />
      <GamifiedLearning title="Gamified Learning with Levels" />
      <LearningDnaAssessment startHref={LINKS.start} />
      <Paths />

      <Section id="how" label="How it works" title="Three steps to ready">
        <Steps
          items={[
            { title: "Pick what you are writing", body: "Your school and courses, JAMB subjects, or your professional papers and diet." },
            { title: "Sit a real past paper", body: "The same number of questions, the same time and the same marking." },
            { title: "Learn why", body: "Every answer is explained, and we show which topic to fix next." },
          ]}
        />
        <p className="pt-12">
          <a href={LINKS.how} className={LINK}>See how it works for students, centres and ambassadors</a>
        </p>
      </Section>

      <Section
        id="pricing"
        label="Pricing"
        title="Free to start. One price for Premium."
        intro="Practise every day for free. When exams get close, Premium opens every paper, every explanation and offline downloads."
      >
        <Plans compact />
        <p className="pt-8">
          <a href={LINKS.pricing} className={LINK}>Compare plans and ways to pay</a>
        </p>
      </Section>

      <Partners />

      <section id="faq" aria-labelledby="faq-title" className="scroll-mt-24 py-14 lg:py-24">
        <Wrap className="grid gap-10 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16">
          <div className="flex flex-col gap-5 lg:sticky lg:top-32 lg:self-start" data-reveal="up">
            <Label>Questions</Label>
            <h2 id="faq-title" className="text-[38px] leading-[1.02] font-[750] tracking-[-0.045em] text-ink sm:text-[46px] lg:text-[64px]">
              <Words text="Things students ask us" />
            </h2>
            <a href={LINKS.faq} className={`${BTN.secondary} mt-2 self-start`}>
              All questions and answers <Arrow />
            </a>
          </div>
          <Accordion items={faqs} />
        </Wrap>
      </section>

      <Cta title="Your next exam is coming. Start with one paper." body="Sign up with your email, pick your path, and sit your first past paper in a few minutes.">
        <a href={LINKS.start} className={BTN.navy}>
          Start practising <Arrow />
        </a>
        <a href={LINKS.book} className={BTN.white}>Book a session</a>
      </Cta>
    </SiteShell>
  );
}
