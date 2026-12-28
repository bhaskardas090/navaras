"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useLearner } from "@/components/hub/LearnerProvider";
import { appLogin, appSection } from "@/lib/app/paths";
import type { Quiz, SectionSummary } from "@/lib/content/hub";
import { WIDE, img } from "@/lib/img";
import { Icon, type IconName } from "./icons";
import { Steps } from "./parts";

const LETTERS = "ABCDEFGH";
type Stage = "start" | "question" | "results";

/** A quiz, a question to a screen: what to expect, the questions, then the score with every answer explained. */
export default function AppQuiz({ section: s, quiz, nextSection }: { section: SectionSummary; quiz: Quiz; nextSection?: SectionSummary }) {
  const pathname = usePathname();
  const { ready, learner, progress, recordQuiz } = useLearner();
  const [stage, setStage] = useState<Stage>("start");
  const [at, setAt] = useState(0);
  const [choice, setChoice] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const [answers, setAnswers] = useState<number[]>([]);
  const [before, setBefore] = useState<number | null>(null);
  const note = useRef<HTMLDivElement>(null);

  const total = quiz.questions.length;
  const record = learner ? progress.quizzes[quiz.id] : undefined;
  const right = answers.filter((a, i) => a === quiz.questions[i]?.answer).length;
  const pct = Math.round((right / total) * 100);

  // Each question, and the results, start from the top.
  useEffect(() => {
    if (stage !== "start") window.scrollTo(0, 0);
  }, [stage, at]);
  useEffect(() => {
    if (checked) note.current?.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [checked]);

  const start = () => {
    setBefore(record?.best ?? null);
    setAt(0);
    setChoice(null);
    setChecked(false);
    setAnswers([]);
    setStage("question");
  };
  const go = () => {
    if (!checked) {
      if (choice === null) return;
      setChecked(true);
      setAnswers((a) => [...a, choice]);
    } else if (at < total - 1) {
      setAt(at + 1);
      setChoice(null);
      setChecked(false);
    } else {
      // `answers` already holds this question's answer, added when it was checked.
      recordQuiz(quiz.id, pct);
      setStage("results");
    }
  };

  const picture = s.img && <img {...img(s.img, "(max-width: 899px) 100vw, 900px", WIDE)} alt="" className="ap-quiz__img" />;
  const top = (icon: IconName, label: string, text: string) => (
    <header className="ap-topbar">
      <Link href={appSection(s)} className="ap-round ap-round--clear" aria-label={label}>
        <Icon name={icon} size={22} width={2.4} />
      </Link>
      <span>{text}</span>
    </header>
  );

  if (stage === "question") {
    const q = quiz.questions[at];
    const ok = choice === q.answer;
    return (
      <div className="ap-quiz ap-quiz--ask">
        <header className="ap-topbar">
          <Link href={appSection(s)} className="ap-round ap-round--clear" aria-label="Close the quiz">
            <Icon name="close" size={22} width={2.4} />
          </Link>
          <Steps total={total} at={at + 1} label={`Question ${at + 1} of ${total}`} />
        </header>
        <div className="ap-quiz__body">
          {picture}
          <div>
            <span className="ap-quiet">
              {s.title}, question {at + 1} of {total}
            </span>
            <h1 id="ap-q">{q.text}</h1>
          </div>
          <div className="ap-answers" role="radiogroup" aria-labelledby="ap-q">
            {q.options.map((label, i) => (
              <button
                key={i}
                type="button"
                role="radio"
                aria-checked={choice === i}
                aria-disabled={checked}
                data-state={checked && i === q.answer ? "right" : checked && choice === i ? "wrong" : choice === i ? "chosen" : undefined}
                onClick={() => !checked && setChoice(i)}
              >
                <span aria-hidden="true">{checked && i === q.answer ? <Icon name="check" size={19} width={3} /> : checked && choice === i ? <Icon name="close" size={18} width={3} /> : LETTERS[i]}</span>
                {label}
              </button>
            ))}
          </div>
          <div ref={note} role="status" className="ap-quiz__note" data-ok={ok || undefined}>
            {checked && (
              <>
                <strong>{ok ? "Correct!" : `Not quite. The answer is ${q.options[q.answer]}.`}</strong>
                {q.explain && <span>{q.explain}</span>}
              </>
            )}
          </div>
        </div>
        <div className="ap-foot">
          <button type="button" className="ap-btn ap-btn--big" disabled={choice === null} onClick={go}>
            {!checked ? "Check answer" : at < total - 1 ? "Next question" : "See results"}
          </button>
        </div>
      </div>
    );
  }

  if (stage === "results") {
    const passed = pct >= quiz.pass;
    return (
      <div className="ap-quiz ap-quiz--done">
        {top("close", "Close the results", quiz.title)}
        <div className="ap-quiz__body">
          <section className="ap-score">
            <div className="ap-score__ring" style={{ "--pct": pct } as React.CSSProperties}>
              <svg viewBox="0 0 180 180" aria-hidden="true">
                <circle cx="90" cy="90" r="81" pathLength="100" />
                <circle cx="90" cy="90" r="81" pathLength="100" strokeDasharray={`${pct} 100`} data-on={pct > 0 || undefined} />
              </svg>
              <strong>{pct}%</strong>
              <span>
                {right} of {total} correct
              </span>
            </div>
            <h1>{passed ? (pct === 100 ? "Perfect score!" : "Well done, you passed") : "Almost there"}</h1>
            <p>{passed ? "Your score is saved. Carry on to the next section when you’re ready." : "Read the chapters again and retake the quiz. Your best score is the one that counts."}</p>
            <div className="ap-score__pills">
              <span>
                {passed && <Icon name="check" size={16} width={2.8} />}
                {passed ? "Passed" : `Pass mark ${quiz.pass}%`}
              </span>
              {(before === null || pct > before) && (
                <span>
                  <Icon name="star" size={16} />
                  New best score
                </span>
              )}
            </div>
            <div className="ap-foot ap-score__go">
              <button type="button" className="ap-btn ap-btn--big ap-btn--soft" onClick={start}>
                Retake
              </button>
              {nextSection ? (
                <Link href={appSection(nextSection)} className="ap-btn ap-btn--big">
                  Next section
                </Link>
              ) : (
                <Link href={appSection(s)} className="ap-btn ap-btn--big">
                  Back to the section
                </Link>
              )}
            </div>
          </section>
          <section className="ap-review">
            <h2>Review your answers</h2>
            {quiz.questions.map((q, i) => {
              const good = answers[i] === q.answer;
              return (
                <article key={i} data-ok={good || undefined}>
                  <span aria-hidden="true">
                    <Icon name={good ? "check" : "close"} size={18} width={3} />
                  </span>
                  <div>
                    <strong>{q.text}</strong>
                    <span>
                      Your answer: <b>{q.options[answers[i]]}</b>
                    </span>
                    {!good && (
                      <span>
                        Correct answer: <b data-right="">{q.options[q.answer]}</b>
                      </span>
                    )}
                    {q.explain && <small>{q.explain}</small>}
                  </div>
                </article>
              );
            })}
          </section>
        </div>
      </div>
    );
  }

  const facts = [
    [String(total), total === 1 ? "Question" : "Questions"],
    [`${quiz.pass}%`, "Pass mark"],
    [record ? `${record.best}%` : "None yet", "Your best score"],
    [String(record?.attempts ?? 0), record?.attempts === 1 ? "Attempt" : "Attempts"],
  ];
  return (
    <div className="ap-quiz ap-quiz--start">
      {top("back", "Back to the section", s.title)}
      <div className="ap-quiz__body">
        <div className="ap-quiz__left">
          {picture}
          <div className="ap-facts">
            {facts.map(([v, k]) => (
              <div key={k}>
                <strong>{v}</strong>
                <span>{k}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="ap-quiz__right">
          <div>
            <span className="ap-quiet">{quiz.type}</span>
            <h1>{quiz.title}</h1>
          </div>
          <h2>Before you start</h2>
          <ul className="ap-ticks">
            {["Pick one answer, then check it. You’ll see why it’s right before moving on.", "There’s no time limit. Take it at your own pace.", "Your score is saved to your account. Retake it any time to improve your best."].map((x) => (
              <li key={x}>
                <Icon name="check" size={19} width={2.8} />
                {x}
              </li>
            ))}
          </ul>
          <div className="ap-foot ap-quiz__go" data-wait={!ready || undefined}>
            {ready && !learner ? (
              <Link href={appLogin(pathname)} className="ap-btn ap-btn--big">
                <Icon name="lock" size={20} />
                Log in to take this quiz
              </Link>
            ) : (
              <button type="button" className="ap-btn ap-btn--big" disabled={!ready} onClick={start}>
                <Icon name="play" size={20} />
                Start quiz
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
