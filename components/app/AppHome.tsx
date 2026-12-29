"use client";

import Link from "next/link";
import { useLearner } from "@/components/hub/LearnerProvider";
import { APP_ABHYAS, APP_TALA, appSection, toApp } from "@/lib/app/paths";
import type { HubSummary } from "@/lib/content/hub";
import { WIDE, img } from "@/lib/img";
import { journalStats } from "@/lib/learner/journal";
import { currentSection, nextInSection, sectionStats } from "@/lib/learner/stats";
import { emptyProgress } from "@/lib/learner/types";
import { Icon } from "./icons";
import { useJournal } from "./Journal";
import { Me } from "./portal/shared";
import { Bar, TalaDots, Week, plural } from "./parts";

/** Talas one tap away, from the traditions that are ready; `at` opens the metronome on that tala. */
const QUICK = [
  { name: "Teentaal", at: "system=hindustani&tala=Teentaal", groups: [4, 4, 4, 4], marks: ["X", "2", "0", "3"] },
  { name: "Adi", at: "system=carnatic&tala=Triputa", groups: [4, 2, 2], marks: ["1", "2", "3"] },
  { name: "Rupaka", at: "system=carnatic&tala=Rupaka", groups: [2, 4], marks: ["1", "2"] },
  { name: "Jhaptaal", at: "system=hindustani&tala=Jhaptaal", groups: [2, 3, 2, 3], marks: ["X", "2", "0", "3"] },
];

export default function AppHome({ hub, services }: { hub: HubSummary; services: { name: string; text: string; href: string }[] }) {
  const { ready, learner, progress } = useLearner();
  const { entries } = useJournal();
  const known = learner ? progress : emptyProgress();
  const s = currentSection(hub, known);
  const st = s && sectionStats(s, known);
  const next = s && nextInSection(s, known);
  const started = Boolean(learner && st && st.read > 0);
  const stats = entries && journalStats(entries);
  const work = entries?.find((e) => e.next)?.next;

  return (
    <div className="ap-home">
      {s && st && next && (
        <section className="ap-hero">
          {s.img && <img {...img(s.img, "(max-width: 899px) 100vw, 1000px", WIDE)} alt="" className="ap-hero__img" fetchPriority="high" />}
          <span className="ap-hero__shade" aria-hidden="true" />
          <span className="ap-hero__brand">
            <img src="/images/logo.png" alt="" width={40} height={40} />
            Navaras
          </span>
          <Me />
          {/* Until we know who is reading, the words wait, so one section never turns into another. */}
          <div className="ap-hero__text" data-wait={!ready || undefined}>
            <span className="ap-hero__kicker">{started ? "Continue reading" : "Start reading"}</span>
            <h1>
              <Link href={appSection(s)}>{s.title}</Link>{" "}
              {s.dev && (
                <span lang="sa" className="ap-dev">
                  {s.dev}
                </span>
              )}
            </h1>
            <div className="ap-hero__row">
              <div>
                <span>{next.pos ? `${started ? "Next: " : ""}Chapter ${next.pos}, ${next.title}` : next.title}</span>
                {learner && <Bar pct={st.pct} label="Chapters read in this section" />}
                <small>{learner ? `${st.read} of ${plural(st.total, "chapter", "chapters")} read` : `${plural(st.total, "chapter", "chapters")}, free to read`}</small>
              </div>
              <Link href={toApp(next.href)!} className="ap-btn">
                <Icon name="play" size={18} />
                Read
              </Link>
            </div>
          </div>
        </section>
      )}

      <div className="ap-home__more">
        <section className="ap-block">
          <h2>Practise a tala</h2>
          <div className="ap-quick">
            {QUICK.map((t) => (
              <Link key={t.name} href={`${APP_TALA}?${t.at}`}>
                <TalaDots groups={t.groups} marks={t.marks} size={76} />
                {t.name}
              </Link>
            ))}
          </div>
        </section>

        {learner ? (
          <Link href={APP_ABHYAS} className="ap-practice">
            <span className="ap-practice__head">
              <h2>Your practice</h2>
              {stats && stats.streak > 0 && <strong>{stats.streak} day streak</strong>}
            </span>
            <Week entries={entries ?? []} height={56} />
            <span className="ap-practice__next">
              {work ? (
                <>
                  <strong>Next time:</strong> {work}
                </>
              ) : (
                "Note what you practised today"
              )}
            </span>
          </Link>
        ) : (
          <Link href={APP_ABHYAS} className="ap-practice" data-wait={!ready || undefined}>
            <span className="ap-practice__head">
              <h2>Your practice journal</h2>
              <Icon name="next" size={20} />
            </span>
            <span className="ap-practice__next">Note what you practised each day, how it went and what to work on next. It’s free, and only you can see it.</span>
          </Link>
        )}

        {services.length > 0 && (
          <section className="ap-block ap-home__also">
            <h2>Also from Navaras</h2>
            <div className="ap-rows">
              {services.map((x) => (
                <a key={x.href} href={x.href}>
                  <span>
                    <strong>{x.name}</strong>
                    <small>{x.text}</small>
                  </span>
                  <Icon name="next" size={20} />
                </a>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
