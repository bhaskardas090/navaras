"use client";

import type { CSSProperties } from "react";
import { REST, partsOf, type Tala } from "@/components/Metronome";
import { plainText } from "@/lib/content/plain";

const FINGER = /^(Little|Ring|Middle|Index|Thumb)$/;
/** What the hand does, in words: "Clap", "Wave", "Little finger". */
export const moveOf = (hand: string) => (FINGER.test(hand) ? (hand === "Thumb" ? hand : `${hand} finger`) : hand);

type Props = {
  tala: Tala;
  /** What a section is called: Vibhag, Anga or Bhaga. */
  part: string;
  /** A held bol: ऽ, or a comma in Carnatic. */
  held: string;
  playing: boolean;
  beat: number;
  cycle: number;
  /** The bol sounding, as its place in the theka as written at this speed. */
  bolPos: number;
  speed: number;
  /** Whether several bols share a beat (or one lasts across beats), so the beats show numbers instead. */
  offBeat: boolean;
  /** In Gati: the sollu every beat holds, and the syllable sounding. */
  gati: string[] | null;
  gatiPos: number;
  picked: number;
  onPick: (b: number) => void;
  /** The feet are being shown, so the hand's move isn't named. */
  feet: boolean;
};

/**
 * The tala as a ring, sam at the top. Each beat shows its bol and lights as it comes round; the bol
 * sounding is large in the middle, with where the count is and what the hand does. Everything is sized
 * in cqw, a hundredth of the ring, so it fits any screen.
 */
export default function TalaRing({ tala, part, held, playing, beat, cycle, bolPos, speed, offBeat, gati, gatiPos, picked, onPick, feet }: Props) {
  const n = tala.hands.length;
  const now = playing && beat >= 0 ? beat : picked;
  const bol = (i: number) => (tala.bols[i % n] === REST ? "ऽ" : plainText(tala.bols[i % n]));
  const words = !offBeat && !gati;

  // As large as the count of beats allows, with room between them.
  const size = Math.min(18.6, (0.78 * 2 * Math.PI * 43) / n);
  const radius = 50 - size * 0.62;
  const at = (i: number, r: number) => {
    const a = (2 * Math.PI * i) / n - Math.PI / 2;
    return { left: `${(50 + r * Math.cos(a)).toFixed(2)}%`, top: `${(50 + r * Math.sin(a)).toFixed(2)}%` };
  };
  /** The letters in the longest piece of a word that can't break, which it must have room for. */
  const longest = (w: string) => Math.max(...w.split("-").map((x) => x.length));
  const fit = (w: string, most: number, room: number) => Math.min(most, room / (Math.max(1, longest(w)) * 0.56));

  /** The big word stays on one line, so its whole length counts, hyphen and all. */
  const fitWhole = (w: string) => Math.min(25, 47 / (Math.max(1, w.length) * 0.56));

  const starts = tala.groups.map((_, g) => tala.groups.slice(0, g).reduce((a, b) => a + b, 0));
  const g = starts.findLastIndex((s) => s <= now);
  const symbols = tala.symbols?.split(" ");
  const signs = symbols ?? tala.marks;

  /** The bols inside the beat, written out when there are several. */
  const cycles = Number.isInteger(speed) ? 1 : 2;
  const parts: (number | null)[] = gati ? gati.map((_, k) => k) : offBeat ? partsOf((playing && beat >= 0 ? ((cycle - 1) % cycles) * n : 0) + now, speed) : [];
  const first = parts.find((p) => p !== null);
  const big = gati
    ? plainText(gati[playing && gatiPos >= 0 ? gatiPos % gati.length : 0])
    : playing && bolPos >= 0
      ? bol(bolPos)
      : offBeat
        ? first == null
          ? held
          : bol(first)
        : bol(now);

  return (
    <div className="ap-ring">
      <div style={{ "--d": `${size.toFixed(2)}cqw` } as CSSProperties}>
        {tala.hands.map((hand, b) => (
          <button
            key={b}
            type="button"
            className="ap-ring__beat"
            data-kind={hand === "Wave" || (part !== "Anga" && tala.marks?.[starts.findLastIndex((s) => s <= b)] === "0") ? "wave" : hand === "Pause" ? "pause" : starts.includes(b) || (part === "Anga" && hand === "Clap") ? "first" : undefined}
            data-now={b === now || undefined}
            disabled={playing}
            aria-pressed={b === now}
            aria-label={`Beat ${b + 1}: ${bol(b)}, ${moveOf(hand)}`}
            onClick={() => onPick(b)}
            style={{ ...at(b, radius), fontSize: words ? `${fit(bol(b), 4.3, size - 1.6).toFixed(2)}cqw` : `${Math.min(4.3, size * 0.42).toFixed(2)}cqw` }}
          >
            {words ? bol(b) : b + 1}
          </button>
        ))}
        {signs &&
          starts.map((s, i) => (
            <span key={s} className="ap-ring__sign" aria-hidden="true" style={at(s, radius - size * 0.62 - 3.6)}>
              {signs[i]}
            </span>
          ))}
        <div className="ap-ring__mid" aria-hidden="true">
          <strong style={{ fontSize: `calc(${fitWhole(big).toFixed(1)}cqw * var(--bol, 1))` }}>{big}</strong>
          {parts.length > 1 && (
            <span className="ap-ring__parts" data-many={parts.length > 4 || undefined}>
              {parts.map((p, k) => (
                <i key={k} data-now={(playing && (gati ? gatiPos % gati.length === k && gatiPos >= 0 : p !== null && p === bolPos)) || undefined}>
                  {p === null ? held : gati ? plainText(gati[k]) : bol(p)}
                </i>
              ))}
            </span>
          )}
          <span className="ap-ring__where">
            Beat {now + 1}
            {now === 0 ? " · Sam" : symbols ? ` · ${tala.marks?.[g]}` : tala.groups.length > 1 ? ` · ${part} ${g + 1}` : ""}
          </span>
          {!feet && <span className="ap-ring__move">{moveOf(tala.hands[now])}</span>}
        </div>
      </div>
    </div>
  );
}
