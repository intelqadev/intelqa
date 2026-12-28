"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState, type ReactNode } from "react";
import { odb, type OfflineAttempt, type OfflineQuestion } from "@/lib/offline";
import { bundleQuestions, gradeLocally } from "@/lib/grade-local";
import { syncAll } from "@/lib/sync";
import { Gate } from "@/components/gate";
import { KeyedBySearch } from "@/components/keyed";
import { Runner, SessionBar, type Driver } from "@/components/session/runner";
import { ButtonLink } from "@/components/ui/button";
import { StatePage } from "@/components/practice/ui";

/** Runs a session from a downloaded course with no connection. */
export default function PlayPage() {
  return (
    <Gate>
      <Suspense>
        <KeyedBySearch>
          <Play />
        </KeyedBySearch>
      </Suspense>
    </Gate>
  );
}

function Play() {
  const c = useSearchParams().get("c") ?? "";
  const router = useRouter();
  const [attempt, setAttempt] = useState<OfflineAttempt | null>(null);
  const [map, setMap] = useState<Map<string, OfflineQuestion> | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    (async () => {
      const a = await odb().offlineAttempts.get(c);
      if (!a) return setMissing(true);
      if (a.submittedAt) return router.replace(`/result?c=${c}`);
      const { map } = await bundleQuestions(a.courseId);
      setMap(map);
      setAttempt(a);
    })();
  }, [c, router]);

  const driver = useMemo<Driver | null>(() => {
    if (!attempt || !map) return null;
    const questions = attempt.questionIds
      .filter((id) => map.has(id))
      .map((id, n) => {
        const q = map.get(id)!;
        return { id, text: q.text, options: attempt.optionOrders[n].map((k) => ({ key: k, text: q.options[k] })), imageUrl: q.imageUrl, imageAlt: q.imageAlt, imageBytes: null, topicId: q.topicId };
      });
    return {
      mode: attempt.mode,
      title: attempt.courseCode,
      subtitle: attempt.title.replace(" · ", ", "),
      questions,
      initial: attempt.answers,
      deadline: attempt.deadlineAt ? Date.parse(attempt.deadlineAt) : null,
      negativeMark: attempt.negativeMark,
      instantFeedback: attempt.mode === "topic",
      offline: true,
      save: (qid, a) => {
        odb().offlineAttempts.where("clientId").equals(c).modify((row) => {
          row.answers[qid] = a;
        });
      },
      check: async (qid, choice) => {
        const q = map.get(qid)!;
        const correct = choice != null && choice === q.correctOption;
        return { correct, xp: choice == null ? 0 : 1 + (correct ? 2 : 0), question: { ...q } };
      },
      submit: async (auto) => {
        const fresh = (await odb().offlineAttempts.get(c))!;
        const end = auto && fresh.deadlineAt ? Date.parse(fresh.deadlineAt) : Date.now();
        const graded = gradeLocally(fresh, map);
        await odb().offlineAttempts.update(c, {
          submittedAt: new Date(end).toISOString(),
          timeTakenSec: Math.max(1, Math.round((end - Date.parse(fresh.startedAt)) / 1000)),
          provisional: { score: graded.score, maxScore: graded.maxScore },
        });
        syncAll().catch(() => {});
        return `/result?c=${c}`;
      },
      onLeave: () => router.push("/home"),
    };
  }, [attempt, map, c, router]);

  if (missing) {
    return (
      <Page>
        <StatePage
          head={<SessionBar title="Practise" onClose={() => router.push("/home")} />}
          glyph="alert"
          title="This is not on this phone any more"
          actions={<ButtonLink href="/home" full className="lg:w-auto lg:flex-none">Go to Home</ButtonLink>}
        >
          It may have been cleared with the browser&apos;s data. Your saved courses are still on Practise.
        </StatePage>
      </Page>
    );
  }
  if (!driver) {
    return (
      <Page>
        <StatePage head={<SessionBar title="Opening" onClose={() => router.push("/home")} />} spinner title="Getting your exam ready">
          The clock starts when the first question shows.
        </StatePage>
      </Page>
    );
  }
  return <Runner d={driver} onDone={(url) => router.replace(url)} />;
}

function Page({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[560px] flex-col px-6 lg:max-w-[720px] lg:px-0 lg:pt-6" style={{ paddingTop: "env(safe-area-inset-top)" }}>
      {children}
    </div>
  );
}
