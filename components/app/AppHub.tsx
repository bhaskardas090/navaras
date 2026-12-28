"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { useLearner } from "@/components/hub/LearnerProvider";
import { APP_LEARNING, appItem, appSection } from "@/lib/app/paths";
import type { HubSummary, SectionSummary } from "@/lib/content/hub";
import { CARD, img } from "@/lib/img";
import { sectionStats, totals } from "@/lib/learner/stats";
import type { Progress } from "@/lib/learner/types";
import { Icon } from "./icons";
import { Bar, Notice, plural } from "./parts";

const holds = (s: SectionSummary) => [plural(s.chapters.length, "chapter", "chapters"), ...(s.quizzes.length ? [s.quizzes.length === 1 ? "a quiz" : `${s.quizzes.length} quizzes`] : [])].join(" and ");

/** The library: every section, by topic, with a search over sections, chapters and quizzes. */
export default function AppHub({ hub }: { hub: HubSummary }) {
  const { learner, progress } = useLearner();
  const [topic, setTopic] = useState("all");
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState("");
  const field = useRef<HTMLInputElement>(null);
  const t = totals(hub, progress);

  const topics = [{ id: "all", name: "All" }, ...hub.categories.filter((c) => hub.sections.some((s) => s.cat === c.id))];
  const list = topic === "all" ? hub.sections : hub.sections.filter((s) => s.cat === topic);
  /** On a phone the first section not started yet is shown large, above the rest. */
  const big = topic === "all" ? (list.find((s) => s.img && sectionStats(s, progress).status === "Not started") ?? list[0]) : undefined;

  const words = query.trim().toLowerCase();
  const has = (...text: string[]) => text.some((x) => x.toLowerCase().includes(words));
  const found = !words
    ? []
    : hub.sections.flatMap((s) => [
        ...(has(s.title, s.dev) ? [{ key: s.id, href: appSection(s), title: s.title, sub: holds(s) }] : []),
        ...s.chapters.filter((c) => has(c.title)).map((c) => ({ key: c.id, href: appItem(s, c), title: c.title, sub: `Chapter in ${s.title}` })),
        ...s.quizzes.filter((q) => has(q.title)).map((q) => ({ key: q.id, href: appItem(s, q), title: q.title, sub: `Quiz in ${s.title}` })),
      ]);

  return (
    <div className="ap-page ap-hub" data-searching={searching || undefined}>
      <header className="ap-hub__head">
        <div>
          <h1 className="ap-title">Natyashastra Hub</h1>
          <span className="ap-quiet">
            {plural(hub.sections.length, "section", "sections")}, {plural(t.chapters, "chapter", "chapters")}, {plural(t.quizzes, "quiz", "quizzes")}
          </span>
        </div>
        <button
          type="button"
          className="ap-round ap-hub__find"
          aria-label={searching ? "Close the search" : "Search the Hub"}
          aria-expanded={searching}
          onClick={() => {
            setSearching(!searching);
            setQuery("");
            if (!searching) requestAnimationFrame(() => field.current?.focus());
          }}
        >
          <Icon name={searching ? "close" : "search"} size={22} />
        </button>
        <label className="ap-search">
          <Icon name="search" size={20} />
          <input ref={field} type="search" aria-label="Search the Hub" placeholder="Search the Hub" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
      </header>

      {words ? (
        found.length ? (
          <div className="ap-rows" aria-live="polite">
            {found.slice(0, 40).map((f) => (
              <Link key={f.key} href={f.href}>
                <span>
                  <strong>{f.title}</strong>
                  <small>{f.sub}</small>
                </span>
                <Icon name="next" size={18} />
              </Link>
            ))}
          </div>
        ) : (
          <Notice title="Nothing found">
            <span>Try another spelling, or a shorter word.</span>
          </Notice>
        )
      ) : (
        <>
          {/* A laptop has it in the side menu. */}
          <Link href={APP_LEARNING} className="ap-hub__mine">
            <Icon name="learning" size={22} />
            <span>
              <strong>My learning</strong>
              <small>{learner ? `${t.read} of ${plural(t.chapters, "chapter", "chapters")} read` : "Your chapters, quizzes and scores"}</small>
            </span>
            <Icon name="next" size={18} />
          </Link>
          <div className="ap-chips ap-chips--slide" role="group" aria-label="Topics">
            {topics.map((c) => (
              <button key={c.id} type="button" aria-pressed={topic === c.id} onClick={() => setTopic(c.id)}>
                {c.name}
              </button>
            ))}
          </div>
          {big && (
            <Link href={appSection(big)} className="ap-feature">
              {big.img && <img {...img(big.img, "100vw", CARD)} alt="" fetchPriority="high" />}
              <span>
                <strong>{big.title}</strong>
                {holds(big)}
              </span>
            </Link>
          )}
          <div className="ap-tiles">
            {list.map((s) => (
              <Tile key={s.id} s={s} progress={learner ? progress : null} hideOnPhone={s === big} />
            ))}
          </div>
          {!list.length && (
            <Notice title="New sections are on their way">
              <span>Check back soon.</span>
            </Notice>
          )}
        </>
      )}
    </div>
  );
}

function Tile({ s, progress, hideOnPhone }: { s: SectionSummary; progress: Progress | null; hideOnPhone: boolean }) {
  const st = progress && sectionStats(s, progress);
  const done = st?.status === "Completed" && st.total > 0;
  return (
    <Link href={appSection(s)} className="ap-tile" data-big={hideOnPhone || undefined} data-done={done || undefined}>
      <span className="ap-tile__img">
        {s.img && <img {...img(s.img, "(max-width: 899px) 50vw, 280px", CARD)} alt="" loading="lazy" decoding="async" />}
        {st && st.read > 0 && <Bar pct={st.pct} />}
      </span>
      <strong>{s.title}</strong>
      <small>{done ? `All ${plural(st.total, "chapter", "chapters")} read` : st && st.read > 0 ? `${st.read} of ${plural(st.total, "chapter", "chapters")} read` : plural(s.chapters.length, "chapter", "chapters")}</small>
    </Link>
  );
}
