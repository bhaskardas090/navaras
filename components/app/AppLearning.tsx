"use client";

import Link from "next/link";
import { useState } from "react";
import { useLearner } from "@/components/hub/LearnerProvider";
import { APP_HUB, APP_LEARNING, appItem, appLogin, appSection } from "@/lib/app/paths";
import type { HubSummary } from "@/lib/content/hub";
import { THUMB, img } from "@/lib/img";
import { sectionStats, type SectionStatus } from "@/lib/learner/stats";
import { Icon } from "./icons";
import { Bar, Facts, Pager, plural } from "./parts";

const FILTERS: { value: "all" | SectionStatus; label: string }[] = [
  { value: "all", label: "All" },
  { value: "In progress", label: "In progress" },
  { value: "Completed", label: "Completed" },
];
/** Sections on each page of the list. */
const PAGE = 5;

/** Every section with how far the learner has got, their quizzes with the scores, and what they read last. */
export default function AppLearning({ hub }: { hub: HubSummary }) {
  const { ready, learner, progress } = useLearner();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["value"]>("all");
  const [page, setPage] = useState(0);

  const head = <h1 className="ap-title">My learning</h1>;
  if (!ready) return <div className="ap-page ap-learning" aria-busy="true">{head}</div>;
  if (!learner)
    return (
      <div className="ap-page ap-learning">
        {head}
        <section className="ap-streak">
          <strong>Log in to see the chapters you’ve read, your quiz scores and where you left off. It’s free.</strong>
          <Link href={appLogin(APP_LEARNING)} className="ap-btn ap-btn--big">
            Log in
          </Link>
        </section>
      </div>
    );

  const all = hub.sections.map((s) => ({ s, st: sectionStats(s, progress) }));
  // Sections already begun come first, finished ones last.
  const rank: Record<SectionStatus, number> = { "In progress": 0, "Not started": 1, Completed: 2 };
  const shown = all.filter((x) => filter === "all" || x.st.status === filter).sort((a, b) => rank[a.st.status] - rank[b.st.status]);
  const at = Math.max(0, Math.min(page, Math.ceil(shown.length / PAGE) - 1));

  const quizzes = all.flatMap(({ s, st }) => s.quizzes.map((q) => ({ s, q, best: progress.quizzes[q.id]?.best, open: st.read > 0 })));
  const waiting = quizzes.filter((x) => x.best === undefined && x.open);
  const taken = quizzes.filter((x) => x.best !== undefined);
  const recent = hub.sections
    .flatMap((s) => s.chapters.filter((c) => progress.read[c.id]).map((c) => ({ s, c, when: progress.read[c.id] })))
    .sort((a, b) => b.when - a.when)
    .slice(0, 4);

  return (
    <div className="ap-page ap-learning">
      {head}
      <Facts hub={hub} progress={progress} />

      <div className="ap-profile__cols">
        <section>
          <h2>Your sections</h2>
          <div className="ap-seg" role="group" aria-label="Show">
            {FILTERS.map((f) => (
              <button
                key={f.value}
                type="button"
                aria-pressed={filter === f.value}
                onClick={() => {
                  setFilter(f.value);
                  setPage(0);
                }}
              >
                {f.label}
              </button>
            ))}
          </div>
          <div className="ap-learning__list">
            {shown.slice(at * PAGE, (at + 1) * PAGE).map(({ s, st }) => (
              <Link key={s.id} href={appSection(s)} className="ap-going">
                {s.img ? <img {...img(s.img, "92px", THUMB)} alt="" loading="lazy" decoding="async" /> : <span className="ap-going__none" />}
                <span>
                  <strong>{s.title}</strong>
                  <Bar pct={st.pct} />
                  <small>
                    {st.read} of {plural(st.total, "chapter", "chapters")}
                    {s.quizzes.length > 0 && ` · ${st.quizDone} of ${plural(s.quizzes.length, "quiz", "quizzes")}`}
                  </small>
                </span>
              </Link>
            ))}
            {!shown.length && (
              <p className="ap-quiet">
                {filter === "Completed" ? "No finished sections yet." : "Nothing yet."} <Link href={APP_HUB}>Choose a section to read</Link>
              </p>
            )}
          </div>
          <Pager at={at} pages={Math.ceil(shown.length / PAGE)} onPage={setPage} label="Pages of sections" back="Back" next="Next" />
        </section>

        <div>
          <section>
            <h2>Quizzes to take</h2>
            {waiting.length ? (
              <div className="ap-cards">
                {waiting.map(({ s, q }) => (
                  <Link key={q.id} href={appItem(s, q)} className="ap-card">
                    <Icon name="quiz" size={25} />
                    <span>
                      <strong>{q.title}</strong>
                      <small>{s.title}</small>
                    </span>
                    <b>Start</b>
                  </Link>
                ))}
              </div>
            ) : (
              <p className="ap-quiet">Read a chapter, and its section’s quiz shows here.</p>
            )}
          </section>
          {taken.length > 0 && (
            <section>
              <h2>Your scores</h2>
              <div className="ap-cards">
                {taken.map(({ s, q, best }) => (
                  <Link key={q.id} href={appItem(s, q)} className="ap-card">
                    <Icon name="check" size={25} />
                    <span>
                      <strong>{q.title}</strong>
                      <small>{s.title}</small>
                    </span>
                    <b>{best}%</b>
                  </Link>
                ))}
              </div>
            </section>
          )}
          {recent.length > 0 && (
            <section>
              <h2>Recently read</h2>
              <div className="ap-rows">
                {recent.map(({ s, c }) => (
                  <Link key={c.id} href={appItem(s, c)}>
                    <span>
                      <strong>{c.title}</strong>
                      <small>{s.title}</small>
                    </span>
                    <Icon name="next" size={18} />
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
