import type { CSSProperties, ReactNode } from "react";
import type { HubSummary } from "@/lib/content/hub";
import { byDay, shift, today, type Entry } from "@/lib/learner/journal";
import { sectionStats, totals } from "@/lib/learner/stats";
import type { Progress } from "@/lib/learner/types";
import { Icon } from "./icons";

/** Small pieces shared by the app's screens. */

export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function Bar({ pct, label }: { pct: number; label?: string }) {
  return (
    <span className="ap-bar" role={label ? "progressbar" : undefined} aria-label={label} aria-valuenow={label ? pct : undefined} aria-valuemin={label ? 0 : undefined} aria-valuemax={label ? 100 : undefined}>
      <span style={{ width: `${pct}%` }} />
    </span>
  );
}

/** How far along: one short line for each chapter or question. */
export function Steps({ total, at, label }: { total: number; at: number; label: string }) {
  return (
    <div className="ap-steps" role="img" aria-label={label}>
      {Array.from({ length: total }, (_, i) => (
        <span key={i} data-on={i < at || undefined} />
      ))}
    </div>
  );
}

/** A tala as a small ring: the sam is the big dot, talis are filled, khalis are open. */
export function TalaDots({ groups, marks, size = 64 }: { groups: number[]; marks?: string[]; size?: number }) {
  const n = groups.reduce((a, b) => a + b, 0);
  const c = size / 2;
  const r = c - 7;
  const first = new Map<number, string>();
  let at = 0;
  groups.forEach((g, i) => {
    first.set(at, marks?.[i] ?? "");
    at += g;
  });
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true" className="ap-dots">
      {Array.from({ length: n }, (_, i) => {
        const a = (2 * Math.PI * i) / n - Math.PI / 2;
        const mark = first.get(i);
        const khali = mark === "0" || mark === "Druta";
        return (
          <circle
            key={i}
            // Rounded, so the server's and the browser's numbers are the same.
            cx={(c + r * Math.cos(a)).toFixed(1)}
            cy={(c + r * Math.sin(a)).toFixed(1)}
            r={i === 0 && mark !== "0" ? 5.5 : mark === undefined ? (n > 20 ? 1.4 : 1.9) : khali && mark === "0" ? 3.6 : 4}
            data-kind={mark === undefined ? "beat" : mark === "0" ? "khali" : "tali"}
          />
        );
      })}
      <text x={c} y={c + size * 0.115} textAnchor="middle" fontSize={Math.round(size * 0.33)}>
        {n}
      </text>
    </svg>
  );
}

/** The last seven days' practice as bars, today's last. */
export function Week({ entries, height = 54 }: { entries: Entry[]; height?: number }) {
  const now = today();
  const days = byDay(entries);
  const span = Array.from({ length: 7 }, (_, i) => shift(now, i - 6));
  const mins = span.map((d) => days.get(d) ?? 0);
  const most = Math.max(60, ...mins);
  return (
    <div className="ap-week" role="img" aria-label={`Minutes practised on each of the last 7 days: ${mins.join(", ")}`} style={{ "--h": `${height}px` } as CSSProperties}>
      {span.map((d, i) => (
        <span key={d} data-today={d === now || undefined} data-none={!mins[i] || undefined}>
          <i style={{ height: Math.max(6, Math.round((mins[i] / most) * height)) }} />
          {dateOf(d).toLocaleDateString("en-IN", { weekday: "short" })}
        </span>
      ))}
    </div>
  );
}

export const dateOf = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};
export const longDay = (s: string) => dateOf(s).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" });

export function Notice({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="ap-notice">
      <strong>{title}</strong>
      {children}
    </div>
  );
}

/** Four numbers: how far the learner has got through the whole Hub. */
export function Facts({ hub, progress }: { hub: HubSummary; progress: Progress }) {
  const t = totals(hub, progress);
  const scores = hub.sections.flatMap((s) => s.quizzes).flatMap((q) => progress.quizzes[q.id]?.best ?? []);
  const completed = hub.sections.filter((s) => s.chapters.length > 0 && sectionStats(s, progress).status === "Completed").length;
  return (
    <div className="ap-facts ap-facts--wide">
      {[
        [String(t.read), ` / ${t.chapters}`, "Chapters read"],
        [String(completed), ` / ${hub.sections.length}`, "Sections completed"],
        [String(scores.length), ` / ${t.quizzes}`, "Quizzes taken"],
        [scores.length ? `${Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)}%` : "–", "", "Average quiz score"],
      ].map(([v, of, k]) => (
        <div key={k}>
          <strong>
            {v}
            <small>{of}</small>
          </strong>
          <span>{k}</span>
        </div>
      ))}
    </div>
  );
}

/** The buttons under a list that is shown a page at a time; nothing when it all fits on one. */
export function Pager({ at, pages, onPage, label, back, next }: { at: number; pages: number; onPage: (page: number) => void; label: string; back: string; next: string }) {
  if (pages < 2) return null;
  return (
    <nav className="ap-pager" aria-label={label}>
      <button type="button" className="ap-btn ap-btn--soft ap-btn--small" disabled={at === 0} onClick={() => onPage(at - 1)}>
        <Icon name="back" size={18} />
        {back}
      </button>
      <span>
        Page {at + 1} of {pages}
      </span>
      <button type="button" className="ap-btn ap-btn--soft ap-btn--small" disabled={at === pages - 1} onClick={() => onPage(at + 1)}>
        {next}
        <Icon name="next" size={18} />
      </button>
    </nav>
  );
}
