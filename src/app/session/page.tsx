"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { api, ApiError } from "@/lib/api";
import { odb } from "@/lib/offline";
import type { GradeResult, Session } from "@/lib/types";
import { Gate } from "@/components/gate";
import { KeyedBySearch } from "@/components/keyed";
import { Runner, SessionBar, type Answer, type Driver, type Feedback } from "@/components/session/runner";
import { fmtClock } from "@/components/ui/kit";
import { Button, ButtonLink } from "@/components/ui/button";
import { Modal, ModalText, ModalTitle, QuietButton, StatePage, plural } from "@/components/practice/ui";

export default function SessionPage() {
  return (
    <Gate>
      <Suspense>
        <KeyedBySearch>
          <Online />
        </KeyedBySearch>
      </Suspense>
    </Gate>
  );
}

/** "MTH 101, 2023/2024 exam", "MTH 101, Quiz 4: Indices", "MTH 101, Indices". */
function longName(s: Session, topic: string | null) {
  const code = s.course.code;
  if (s.mode === "quiz") return `${code}, ${s.quiz?.title ?? "quiz"}`;
  if (s.paper) return `${code}, ${s.paper.session} ${s.paper.examType === "test" ? "CA" : s.paper.examType === "post_utme" ? "Post-UTME" : "exam"}`;
  if (s.mode === "topic") return topic ? `${code}, ${topic}` : `${code}, topic practice`;
  if (s.mode === "daily") return `${code}, today's challenge`;
  if (s.mode === "retry") return `${code}, retry mistakes`;
  return `${code}, quick drill`;
}

/** A page outside the runner (loading, errors), sized like the session. */
function Page({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[560px] flex-col px-6 lg:max-w-[720px] lg:px-0 lg:pt-6" style={{ paddingTop: "env(safe-area-inset-top)" }}>
      {children}
    </div>
  );
}

function Online() {
  const id = useSearchParams().get("id") ?? "";
  const router = useRouter();
  const [s, setS] = useState<Session | null>(null);
  const [initial, setInitial] = useState<Record<string, Answer>>({});
  const [skew, setSkew] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [expired, setExpired] = useState<number | null>(null);
  const [resumeOpen, setResumeOpen] = useState(false);
  const [resumeLeft, setResumeLeft] = useState<number | null>(null);
  const [topic, setTopic] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    (async () => {
      setError(null);
      let session: Session | null = null;
      try {
        session = await api<Session>(`/attempts/${id}`);
        odb().cache.put({ path: `/attempts/${id}`, data: session, at: Date.now() }).catch(() => {});
      } catch (e) {
        const saved = await odb().cache.get(`/attempts/${id}`).catch(() => undefined);
        if (saved) session = saved.data as Session;
        else return !cancelled && setError((e as ApiError).message);
      }
      if (cancelled || !session) return;
      if (session.submittedAt) return router.replace(`/result?id=${id}`);

      const offset = Date.parse(session.serverNow) - Date.now();
      // Answers saved on this phone win over the server copy: they're newer.
      const mirror = await odb().sessions.get(id).catch(() => undefined);
      const merged: Record<string, Answer> = {};
      for (const a of session.answers) merged[a.questionId] = { choice: a.choice, flagged: a.flagged, timeSpentMs: a.timeSpentMs };
      Object.assign(merged, mirror?.answers ?? {});

      // Topic practice is named after its topic (E13).
      if (session.mode === "topic") {
        const tid = session.questions.find((q) => q.topicId)?.topicId;
        if (tid) {
          api<{ topics: { id: string; name: string }[] }>(`/catalog/courses/${session.course.id}/topics`)
            .then((r) => !cancelled && setTopic(r.topics.find((t) => t.id === tid)?.name ?? null))
            .catch(() => {});
        }
      }

      setSkew(offset);
      setInitial(merged);
      setS(session);
      if (session.deadlineAt && Date.parse(session.deadlineAt) - offset < Date.now()) {
        setExpired(Object.values(merged).filter((x) => x.choice != null).length);
        api(`/attempts/${id}/submit`, { method: "POST" }).catch(() => odb().sessions.put({ attemptId: id, answers: merged, dirty: [], updatedAt: Date.now(), submitRequestedAt: Date.now() }));
      } else if (Object.keys(merged).length > 0 && !session.instantFeedback && Date.now() - Date.parse(session.startedAt) + offset > 60_000) {
        setResumeLeft(session.deadlineAt ? (Date.parse(session.deadlineAt) - offset - Date.now()) / 1000 : null);
        setResumeOpen(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id, router, tick]);

  const flush = useCallback(async () => {
    const m = await odb().sessions.get(id);
    if (!m?.dirty.length) return;
    const sending = [...m.dirty];
    try {
      await api(`/attempts/${id}`, { method: "PATCH", body: { answers: sending.map((questionId) => ({ questionId, ...m.answers[questionId] })) } });
      const latest = await odb().sessions.get(id);
      if (latest) await odb().sessions.update(id, { dirty: latest.dirty.filter((q) => !sending.includes(q) || latest.answers[q] !== m.answers[q]) });
    } catch (e) {
      if ((e as ApiError).status === 410) router.replace(`/result?id=${id}`);
      // Otherwise keep it dirty; the sync watcher retries when the network is back.
    }
  }, [id, router]);

  useEffect(() => {
    const on = () => flush();
    window.addEventListener("online", on);
    return () => window.removeEventListener("online", on);
  }, [flush]);

  const driver = useMemo<Driver | null>(() => {
    if (!s) return null;
    let flushTimer: ReturnType<typeof setTimeout> | null = null;
    return {
      mode: s.mode,
      title: s.mode === "topic" && topic ? topic : s.course.code,
      subtitle: longName(s, topic),
      questions: s.questions,
      initial,
      deadline: s.deadlineAt ? Date.parse(s.deadlineAt) - skew : null,
      negativeMark: s.negativeMark,
      instantFeedback: s.instantFeedback,
      offline: false,
      save: (qid, a) => {
        const db = odb();
        db.transaction("rw", db.sessions, async () => {
          const m = (await db.sessions.get(id)) ?? { attemptId: id, answers: {}, dirty: [], updatedAt: 0 };
          m.answers[qid] = a;
          if (!m.dirty.includes(qid)) m.dirty.push(qid);
          m.updatedAt = Date.now();
          await db.sessions.put(m);
        }).then(() => {
          if (flushTimer) clearTimeout(flushTimer);
          flushTimer = setTimeout(flush, 400);
        });
      },
      check: async (qid, choice) => api<Feedback>(`/attempts/${id}/check`, { method: "POST", body: { questionId: qid, choice } }),
      submit: async () => {
        if (flushTimer) clearTimeout(flushTimer);
        await flush();
        try {
          const r = await api<GradeResult>(`/attempts/${id}/submit`, { method: "POST" });
          sessionStorage.setItem(`iq-grade-${id}`, JSON.stringify(r));
          await odb().sessions.delete(id).catch(() => {});
          return `/result?id=${id}`;
        } catch (e) {
          const err = e as ApiError;
          if (err.offline || err.status >= 500) {
            const m = await odb().sessions.get(id);
            await odb().sessions.put({ ...(m ?? { attemptId: id, answers: {}, dirty: [], updatedAt: Date.now() }), submitRequestedAt: Date.now() });
            throw new Error("No connection");
          }
          if (err.status === 409) return `/result?id=${id}`;
          throw err;
        }
      },
      onAsk: (qid, choice) => router.push(`/ask?q=${qid}&n=${s.questions.findIndex((x) => x.id === qid) + 1}${choice != null ? `&chosen=${choice}` : ""}`),
      onLeave: () => router.push("/home"),
    };
  }, [s, initial, skew, id, flush, router, topic]);

  // E1 error: nothing has started, so no time is lost.
  if (error) {
    return (
      <Page>
        <StatePage
          head={<SessionBar title="Practise" onClose={() => router.push("/practise")} />}
          glyph="alert"
          title="We could not open this"
          actions={
            <>
              <Button full className="lg:w-auto lg:flex-none" onClick={() => setTick((t) => t + 1)}>Try again</Button>
              <QuietButton href="/practise">Back to Practise</QuietButton>
            </>
          }
        >
          The clock has not started, so you have lost no time.{/connection/i.test(error) ? "" : ` ${error}`}
        </StatePage>
      </Page>
    );
  }
  // E1 loading
  if (!driver || !s) {
    return (
      <Page>
        <StatePage head={<SessionBar title="Opening" onClose={() => router.push("/home")} />} spinner title="Getting your exam ready">
          The clock starts when the first question shows.
        </StatePage>
      </Page>
    );
  }

  if (!s.questions.length) {
    return (
      <Page>
        <StatePage head={<SessionBar title={driver.subtitle} onClose={() => router.push("/practise")} />} glyph="alert" title="This has no questions" actions={<ButtonLink href="/practise" full className="lg:w-auto lg:flex-none">Go to Practise</ButtonLink>}>
          The questions in it were taken down. Start a new one from Practise.
        </StatePage>
      </Page>
    );
  }

  // Time ran out while away: it was submitted for them.
  if (expired != null) {
    return (
      <Page>
        <StatePage
          head={<SessionBar title={driver.subtitle} onClose={() => router.push("/home")} />}
          glyph="stopwatch"
          title="Time ran out while you were away"
          actions={
            <>
              <ButtonLink href={`/result?id=${id}`} full className="lg:w-auto lg:flex-none">See my result</ButtonLink>
              <QuietButton href="/home">Go to Home</QuietButton>
            </>
          }
        >
          We submitted your {plural(expired, "answer")} at {new Date(Date.parse(s.deadlineAt!) - skew).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}, when the time ended. Blanks count as skipped.
        </StatePage>
      </Page>
    );
  }

  const answered = Object.values(initial).filter((x) => x.choice != null).length;
  return (
    <>
      <Runner d={driver} onDone={(url) => router.replace(url)} />
      {/* E12 */}
      <Modal open={resumeOpen} onClose={() => setResumeOpen(false)} label="Pick up where you left off">
        <ModalTitle>Pick up where you left off</ModalTitle>
        <ModalText>
          {driver.subtitle}. {answered} of {s.questions.length} answered{resumeLeft != null ? `, ${fmtClock(resumeLeft)} left` : ""}.
        </ModalText>
        <div className="flex flex-col gap-2.5">
          <Button full onClick={() => setResumeOpen(false)}>Resume</Button>
          <Button kind="secondary" full onClick={async () => { setResumeOpen(false); await driver.submit(false).then((u) => router.replace(u)).catch(() => {}); }}>Submit what I have</Button>
        </div>
      </Modal>
    </>
  );
}
