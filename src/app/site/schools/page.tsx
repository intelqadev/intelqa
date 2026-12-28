import { LINKS } from "@/components/site/content";
import { pageMeta } from "@/components/site/meta";
import { SiteShell } from "@/components/site/shell";
import { Arrow, BTN, Cta, PageHero, Section, Steps, Tile, TileGrid } from "@/components/site/ui";

export const metadata = pageMeta(
  "/schools",
  "IntelQA for schools and course reps",
  "Turn your department's past papers into checked practice questions. Upload a paper, review each question, publish it to your students.",
);

export default function Schools() {
  return (
    <SiteShell current="/schools">
      <PageHero
        label="For schools, departments and course reps"
        ghost="Schools"
        title="Turn past papers into practice your students can trust"
        intro="Course reps and lecturers use the IntelQA admin console to upload past papers, check every question and answer, and publish them to the students who take the course."
      >
        <a href={LINKS.book} className={BTN.primary}>Book a session <Arrow /></a>
        <a href={LINKS.admin} className={BTN.secondary}>Admin sign in</a>
      </PageHero>

      <Section id="how" label="How a paper goes live" title="From a photo of a paper to checked questions">
        <Steps
          cols={4}
          items={[
            { title: "Upload the paper", body: "A typed document, a PDF or photos of the printed paper. The course and session are read from the header." },
            { title: "We read it", body: "Questions, options and answer keys are pulled out, including keys on the last page." },
            { title: "A person checks each one", body: "You see the original next to each question. Fix it, write the explanation, approve it." },
            { title: "Publish", body: "Students taking the course are told there is a new paper. Nothing goes live unchecked." },
          ]}
        />
      </Section>

      <Section id="console" label="The admin console" title="Everything a course rep needs">
        <TileGrid>
          <Tile glyph="file" tone="sky" title="Question bank">Every question in your courses, with its topic, explanation and history.</Tile>
          <Tile glyph="list" tone="mint" title="Quizzes">Put together timed sets for CA tests and exam prep, up to 50 questions.</Tile>
          <Tile glyph="cards" tone="sun" title="Flashcards from notes">Upload a handout or a chapter of notes. Cards are written for you to read and fix before they go out.</Tile>
          <Tile glyph="report" tone="coral" title="Reports from students">Students report questions that look wrong. Three reports hide a question until you check it.</Tile>
          <Tile glyph="chart" title="How students are doing">See which topics a course is weakest in and how many students are practising.</Tile>
          <Tile glyph="shield" title="Only your courses">Admins see and edit only the courses they are given. Changing a live answer key re-marks every past attempt.</Tile>
        </TileGrid>
      </Section>

      <Cta title="Bring your department on board" body="Book a walkthrough for your school or department and we will set up your courses with you.">
        <a href={LINKS.book} className={BTN.navy}>Book a session</a>
      </Cta>
    </SiteShell>
  );
}
