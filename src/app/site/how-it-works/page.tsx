import { LINKS, PARTNER_NAIRA, naira } from "@/components/site/content";
import { pageMeta } from "@/components/site/meta";
import { SiteShell } from "@/components/site/shell";
import { Phone, ScreenResult } from "@/components/site/phone";
import { BTN, Cta, PageHero, Section, Stage, Steps } from "@/components/site/ui";

export const metadata = pageMeta(
  "/how-it-works",
  "How it works · IntelQA",
  "How IntelQA works for students, tutorial centres and campus ambassadors: sign up, pick your path, sit real past papers, learn why and climb the boards.",
);

export default function HowItWorks() {
  return (
    <SiteShell current="/how-it-works">
      <PageHero
        label="How it works"
        ghost="How"
        title="From sign-up to exam-ready"
        intro="Students practise. Tutorial centres follow their students' progress. Ambassadors bring their friends along. Here is how each one works."
        aside={<Stage tilt={4}><Phone label="A result: 38 out of 50 in MTH 101"><ScreenResult /></Phone></Stage>}
      >
        <a href="#students" className={BTN.primary}>Students</a>
        <a href="#centres" className={BTN.secondary}>Centres</a>
        <a href="#ambassadors" className={BTN.secondary}>Ambassadors</a>
      </PageHero>

      <Section id="students" label="For students" title="Five steps, then repeat until exam day">
        <Steps
          cols={5}
          items={[
            { title: "Sign up", body: "With your email. We send a code, then you set a password." },
            { title: "Pick your path", body: "Your school and courses, your JAMB subjects, or your exam body, level and diet." },
            { title: "Sit papers", body: "A full exam on the real clock, or a quick drill when you have ten minutes." },
            { title: "Learn why", body: "Read why each answer is right, see your weakest topic, and practise it next." },
            { title: "Climb the boards", body: "After 3 ranked tests you join your course board. Keep your streak going." },
          ]}
        />
        <p className="pt-10"><a href={LINKS.start} className={BTN.primary}>Start practising</a></p>
      </Section>

      <Section id="centres" label="For tutorial centres" title="Your class, with a dashboard">
        <Steps
          cols={4}
          items={[
            { title: "Book a session", body: "We show you the dashboard and set up your centre with you." },
            { title: "Share your link", body: "You get a link and a short code, like FINEPOINT. Students join through it." },
            { title: "See who needs help", body: "Students who agree to share show up with scores, weak topics and when they last practised." },
            { title: `Earn ${naira(PARTNER_NAIRA)}`, body: "For every student you brought who pays for Premium, on every renewal, straight to your bank." },
          ]}
        />
        <p className="flex flex-wrap gap-3 pt-10">
          <a href={LINKS.book} className={BTN.primary}>Book a session</a>
          <a href={LINKS.centres} className={BTN.quiet}>More for centres</a>
        </p>
      </Section>

      <Section id="ambassadors" label="For campus ambassadors" title="Bring your coursemates, earn as they pay">
        <Steps
          cols={4}
          items={[
            { title: "Get invited", body: "We invite ambassadors on each campus. Ask us if you'd like to be one." },
            { title: "Share your link", body: "Post it in your department group chat or pass it around in class." },
            { title: "Track sign-ups", body: "You see first names and who has paid. Never anyone's scores." },
            { title: `Earn ${naira(PARTNER_NAIRA)}`, body: "Each time someone you brought pays for Premium, paid out automatically." },
          ]}
        />
        <p className="pt-10"><a href={LINKS.book} className={BTN.primary}>Ask about becoming an ambassador</a></p>
      </Section>

      <Cta title="Questions before you start?" body="Book a short session and we will walk you through it.">
        <a href={LINKS.book} className={BTN.navy}>Book a session</a>
        <a href={LINKS.faq} className={BTN.white}>Read the FAQ</a>
      </Cta>
    </SiteShell>
  );
}
