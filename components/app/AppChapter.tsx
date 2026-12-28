"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import RichText from "@/components/RichText";
import { useLearner } from "@/components/hub/LearnerProvider";
import { appItem, appLogin, appSection, toApp } from "@/lib/app/paths";
import { lessonText, type Chapter, type SectionSummary } from "@/lib/content/hub";
import { nextInSection, sectionStats } from "@/lib/learner/stats";
import { emptyProgress } from "@/lib/learner/types";
import { Icon } from "./icons";
import { Steps, plural } from "./parts";

const SIZES = [1, 1.12, 1.25];
const SIZE_KEY = "navaras:app-text";

/** A short first paragraph is set larger, as an opening line. */
const opens = (html: string) => {
  const first = /^\s*<p[^>]*>([\s\S]*?)<\/p>/.exec(html)?.[1];
  const text = first ? lessonText(first) : "";
  return text.length > 20 && text.length <= 200;
};

/**
 * A lesson: only the words, with the way back, on and "Mark as read". On a laptop its section's chapters
 * are at the side, and that list turns into every section to switch to another.
 */
export default function AppChapter({ section: s, chapter: c, sections, nextSection }: { section: SectionSummary; chapter: Chapter; sections: SectionSummary[]; nextSection?: SectionSummary }) {
  const pathname = usePathname();
  const { ready, learner, progress, setRead, visit } = useLearner();
  const [size, setSize] = useState(0);
  const [switching, setSwitching] = useState(false);
  const switcher = useRef<HTMLButtonElement>(null);
  const at = s.chapters.findIndex((x) => x.id === c.id);
  const read = Boolean(learner && progress.read[c.id]);
  const prev = s.chapters[at - 1];
  const after = s.chapters[at + 1];
  const quiz = s.quizzes[0];
  const nextFirst = nextSection && (nextSection.chapters[0] ?? nextSection.quizzes[0]);
  const next = after
    ? { href: appItem(s, after), label: after.title }
    : quiz
      ? { href: appItem(s, quiz), label: "Take the quiz" }
      : nextSection && nextFirst
        ? { href: appSection(nextSection), label: nextSection.title }
        : null;

  useEffect(() => {
    if (learner) visit(s.id, c.id);
    // Once for each opening, not on every progress change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [learner?.id, c.id]);

  useEffect(() => {
    try {
      setSize(Math.min(SIZES.length - 1, Math.max(0, Number(localStorage.getItem(SIZE_KEY)) || 0)));
    } catch {}
  }, []);
  const larger = () => {
    const to = (size + 1) % SIZES.length;
    setSize(to);
    try {
      localStorage.setItem(SIZE_KEY, String(to));
    } catch {}
  };

  const back = prev ? (
    <Link href={appItem(s, prev)} className="ap-round" aria-label={`Previous: ${prev.title}`}>
      <Icon name="back" size={22} width={2.4} />
    </Link>
  ) : (
    <span className="ap-round" data-off="" aria-hidden="true">
      <Icon name="back" size={22} width={2.4} />
    </span>
  );
  const main = learner ? (
    <button type="button" className="ap-btn ap-mark" aria-pressed={read} onClick={() => setRead(c.id, !read)}>
      {read && <Icon name="check" size={20} width={3} />}
      {read ? "Read" : "Mark as read"}
    </button>
  ) : (
    <Link href={next?.href ?? appSection(s)} className="ap-btn ap-mark" data-wait={!ready || undefined}>
      <span>{next ? `Next: ${next.label}` : "Back to the section"}</span>
    </Link>
  );
  const on = next && (
    <Link href={next.href} className="ap-round" aria-label={`Next: ${next.label}`} data-ready={read || undefined}>
      <Icon name="next" size={22} width={2.4} />
    </Link>
  );

  return (
    <div className="ap-read">
      <header className="ap-read__bar">
        <Link href={appSection(s)} className="ap-round ap-round--clear" aria-label={`Back to ${s.title}`}>
          <Icon name="back" size={22} width={2.4} />
        </Link>
        <Steps total={s.chapters.length} at={at + 1} label={`Chapter ${at + 1} of ${s.chapters.length}`} />
        <button type="button" className="ap-round ap-round--clear" aria-label={`Text size: ${["normal", "large", "largest"][size]}. Change it`} onClick={larger}>
          <Icon name="text" size={23} />
        </button>
      </header>

      <aside
        className="ap-read__side"
        aria-label={switching ? "Sections" : "Chapters"}
        onKeyDown={(e) => {
          if (e.key !== "Escape" || !switching) return;
          setSwitching(false);
          switcher.current?.focus();
        }}
      >
        <div className="ap-read__up">
          <Link href={appSection(s)} className="ap-round ap-round--clear" aria-label={`Back to ${s.title}`} title={`Back to ${s.title}`}>
            <Icon name="back" size={19} width={2.6} />
          </Link>
          <button ref={switcher} type="button" aria-expanded={switching} aria-controls="ap-side-list" onClick={() => setSwitching(!switching)}>
            <span>
              <small>{switching ? "Choose a section" : "Switch section"}</small>
              <strong>{s.title}</strong>
            </span>
            <Icon name="down" size={18} width={2.6} />
          </button>
        </div>
        <div id="ap-side-list" className="ap-read__list">
          {switching
            ? sections.map((x) => {
                // Opens where they left off in it, or at its first chapter.
                const known = learner ? progress : emptyProgress();
                const to = nextInSection(x, known);
                const st = sectionStats(x, known);
                return (
                  <Link key={x.id} href={(to && toApp(to.href)) ?? appSection(x)} aria-current={x.id === s.id ? "true" : undefined} onClick={() => setSwitching(false)}>
                    <div>
                      {x.title}
                      <small>{st.read > 0 ? `${st.read} of ${plural(st.total, "chapter", "chapters")} read` : plural(x.chapters.length, "chapter", "chapters")}</small>
                    </div>
                  </Link>
                );
              })
            : s.chapters.map((x, i) => (
                <Link key={x.id} href={appItem(s, x)} aria-current={x.id === c.id ? "page" : undefined}>
                  <span>{learner && progress.read[x.id] ? <Icon name="check" size={17} width={3} /> : i + 1}</span>
                  {x.title}
                </Link>
              ))}
          {!switching &&
            s.quizzes.map((q) => (
              <Link key={q.id} href={appItem(s, q)}>
                <span>
                  <Icon name="quiz" size={18} />
                </span>
                {q.title}
              </Link>
            ))}
        </div>
      </aside>

      <article className="ap-read__page">
        <div className="ap-read__head">
          <div>
            <span>
              <span className="ap-read__in">{s.title}, </span>chapter {at + 1} of {s.chapters.length}
            </span>
            <h1>{c.title}</h1>
          </div>
          <div className="ap-read__tools">
            <button type="button" className="ap-round" aria-label="Change the text size" onClick={larger}>
              <Icon name="text" size={22} />
            </button>
            {back}
            {main}
            {on}
          </div>
        </div>
        {c.body && (
          <div style={{ zoom: SIZES[size] }}>
            <RichText html={c.body} className={`lesson${opens(c.body) ? " ap-opens" : ""}`} />
          </div>
        )}
        {ready && !learner && (
          <div className="ap-read__login">
            <span>
              <strong>Want to save your progress?</strong>
              Log in to mark chapters as read and take the quizzes.
            </span>
            <Link href={appLogin(pathname)} className="ap-btn">
              Log in
            </Link>
          </div>
        )}
      </article>

      <div className="ap-foot ap-read__foot">
        {back}
        {main}
        {learner && on}
      </div>
    </div>
  );
}
