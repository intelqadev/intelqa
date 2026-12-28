import type { Metadata } from "next";
import { DraftNote, SitePage } from "@/components/onboarding/site-page";
import { SUPPORT } from "@/components/onboarding/site-links";
import { siteUrl } from "@/lib/hosts";

export const metadata: Metadata = {
  title: { absolute: "Terms · IntelQA" },
  description: "The rules for using IntelQA.",
  alternates: { canonical: siteUrl("/terms") },
};

export default function Terms() {
  return (
    <SitePage title="Terms" intro="The rules for using IntelQA, in plain words.">
      <DraftNote />
      <h2>Your account</h2>
      <ul>
        <li>One account per person. Use your real name; nicknames are removed from leaderboards.</li>
        <li>Keep your password to yourself. You are responsible for what happens on your account.</li>
      </ul>
      <h2>Fair play</h2>
      <ul>
        <li>Ranked tests must be your own work. Sharing answer keys during a live test, using several accounts or tampering with results can get an account suspended.</li>
        <li>If your account is suspended and you think we got it wrong, write to {SUPPORT}. A person will look at it.</li>
      </ul>
      <h2>Past questions and answers</h2>
      <p>We check every question and answer before it goes live, but mistakes can slip through. Report anything that looks wrong from the question itself and we will fix it. IntelQA is for practice; it does not replace your lecturers, your syllabus or the official exam body.</p>
      <h2>Premium</h2>
      <ul>
        <li>Premium lasts for the period shown when you pay (a semester, a UTME year or an exam diet). It does not renew by itself.</li>
        <li>Payments go through Paystack. If you were charged and Premium did not switch on, write to us with the reference and we will sort it out.</li>
      </ul>
      <h2>Tutorial centres and ambassadors</h2>
      <p>Partners earn a fixed amount when a student they brought pays for Premium. This never changes what the student pays.</p>
      <h2>Changes</h2>
      <p>We may update these terms. If a change matters, we will tell you in the app before it applies.</p>
    </SitePage>
  );
}
