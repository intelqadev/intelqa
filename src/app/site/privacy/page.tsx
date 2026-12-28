import type { Metadata } from "next";
import { DraftNote, SitePage } from "@/components/onboarding/site-page";
import { SUPPORT } from "@/components/onboarding/site-links";
import { siteUrl } from "@/lib/hosts";

export const metadata: Metadata = {
  title: { absolute: "Privacy · IntelQA" },
  description: "What IntelQA collects, why, and who can see it.",
  alternates: { canonical: siteUrl("/privacy") },
};

export default function Privacy() {
  return (
    <SitePage title="Privacy" intro="What we collect, why we need it, and who can see it.">
      <DraftNote />
      <h2>What we collect</h2>
      <ul>
        <li>Your email address and password (the password is stored scrambled; we can&apos;t read it).</li>
        <li>Your name, as it will appear on leaderboards.</li>
        <li>What you are preparing for: your school, department, level and courses; your JAMB subjects; or your exam body, level and papers.</li>
        <li>Your answers, scores and practice times, so we can mark tests, rank boards and show your weak topics.</li>
        <li>Questions you ask about a past question, so we can answer them.</li>
        <li>Payment records for Premium. Card details go to Paystack and never reach us.</li>
      </ul>
      <h2>Who can see it</h2>
      <ul>
        <li>Other students see your name, rank and score on course boards. You can hide yourself from boards in Settings.</li>
        <li>If you joined through a tutorial centre and said yes to sharing, the centre sees your scores and weak topics. You can switch this off in Settings at any time. Centres never see your email, phone number, password or payments.</li>
        <li>Ambassadors who invited you see your first name and whether you have paid, never your scores.</li>
        <li>A small IntelQA team can see your account to fix problems and check fair play.</li>
      </ul>
      <h2>What we don&apos;t do</h2>
      <p>We don&apos;t sell your data and we don&apos;t show ads.</p>
      <h2>Keeping and deleting</h2>
      <p>We keep your account while you use it. To delete it and your results, write to {SUPPORT} from your account email and we will do it within 30 days.</p>
      <h2>Questions</h2>
      <p>Write to {SUPPORT}.</p>
    </SitePage>
  );
}
