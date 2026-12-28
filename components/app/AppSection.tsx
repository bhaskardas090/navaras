"use client";

import Link from "next/link";
import { useLearner } from "@/components/hub/LearnerProvider";
import { APP_HUB, appItem, toApp } from "@/lib/app/paths";
import type { SectionSummary } from "@/lib/content/hub";
import { WIDE, img } from "@/lib/img";
import { nextInSection, sectionStats } from "@/lib/learner/stats";
import { emptyProgress } from "@/lib/learner/types";
import { Icon } from "./icons";
import { Bar, plural } from "./parts";

/** A section: its picture, what it is about, and its chapters and quizzes. */
export default function AppSection({ section: s }: { section: SectionSummary }) {
  const { ready, learner, progress } = useLearner();
  const known = learner ? progress : emptyProgress();
  const st = sectionStats(s, known);
  const next = nextInSection(s, known);
  const done = st.total > 0 && st.status === "Completed";
  const now = s.chapters.find((c) => !known.read[c.id]);
  const go = !learner || st.read === 0 ? "Start reading" : done ? "Read again" : `Continue with ${next?.title}`;

  return (
    <div className="ap-section">
      <section className="ap-section__top">
        <div className="ap-section__img">{s.img && <img {...img(s.img, "(max-width: 899px) 100vw, 45vw", WIDE)} alt="" fetchPriority="high" />}</div>
        <Link href={APP_HUB} className="ap-round ap-round--over ap-section__back" aria-label="Back to the Hub">
          <Icon name="back" size={22} width={2.4} />
        </Link>
        <div className="ap-section__text">
          {s.dev && (
            <span lang="sa" className="ap-dev">
              {s.dev}
            </span>
          )}
          <h1>{s.title}</h1>
          {s.desc && <p>{s.desc}</p>}
          {learner && st.total > 0 && (
            <div className="ap-section__far">
              <Bar pct={st.pct} label="Chapters read in this section" />
              <strong>
                {st.read} of {st.total} read
              </strong>
            </div>
          )}
        </div>
        {next && (
          <div className="ap-foot ap-section__go" data-wait={!ready || undefined}>
            <Link href={toApp(next.href)!} className="ap-btn ap-btn--big">
              <Icon name="play" size={20} />
              <span>{go}</span>
            </Link>
          </div>
        )}
      </section>

      <div className="ap-section__list">
        {s.chapters.length > 0 && (
          <section>
            <h2>Chapters</h2>
            {s.chapters.map((c, i) => {
              const read = Boolean(known.read[c.id]);
              return (
                <Link key={c.id} href={appItem(s, c)} className="ap-chapter" data-now={(learner && c === now) || undefined} data-read={read || undefined}>
                  <span className="ap-chapter__num">{read ? <Icon name="check" size={20} width={3} /> : i + 1}</span>
                  <span>
                    <strong>
                      {c.title}
                      {read && <span className="sr-only"> (read)</span>}
                    </strong>
                    {c.desc && <small>{c.desc}</small>}
                  </span>
                </Link>
              );
            })}
          </section>
        )}
        {s.quizzes.length > 0 && (
          <section>
            <h2>{s.quizzes.length === 1 ? "Quiz" : "Quizzes"}</h2>
            <div className="ap-cards">
              {s.quizzes.map((q) => {
                const rec = known.quizzes[q.id];
                return (
                  <Link key={q.id} href={appItem(s, q)} className="ap-card">
                    <Icon name={ready && !learner ? "lock" : "quiz"} size={25} />
                    <span>
                      <strong>{q.title}</strong>
                      <small>{ready && !learner ? "Log in to take it" : q.type}</small>
                    </span>
                    <b>{rec ? `${rec.best}%` : learner ? "Start" : ""}</b>
                  </Link>
                );
              })}
            </div>
          </section>
        )}
        {!s.chapters.length && !s.quizzes.length && <p className="ap-quiet">{plural(0, "chapter", "chapters")} yet. Check back soon.</p>}
      </div>
    </div>
  );
}
