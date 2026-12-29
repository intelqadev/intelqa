import { ButtonLink } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";

export default function AiTutorEntry() {
  return (
    <section className="flex flex-1 flex-col justify-center gap-5 px-6 py-10 lg:px-0" aria-labelledby="ai-tutor-title">
      <span className="flex h-14 w-14 items-center justify-center rounded-[17px] bg-sky text-navy">
        <Icon name="chat" size={25} />
      </span>
      <div className="flex flex-col gap-2">
        <h1 id="ai-tutor-title" className="font-display text-[32px] leading-tight text-ink lg:text-[38px]">Ask about a question</h1>
        <p className="max-w-[620px] text-[16px] leading-relaxed text-ink2">
          IntelQA&apos;s existing AI help is connected to a specific practice question, so it can use that question and its checked explanation as context. Open a question, review the explanation, then choose Ask.
        </p>
      </div>
      <ButtonLink href="/practise" icon="paper">Find a question to ask about</ButtonLink>
      <p className="max-w-[620px] text-[13px] leading-relaxed text-ink3">
        This entry page does not create a separate chat or change the current AI tutor integration.
      </p>
    </section>
  );
}
