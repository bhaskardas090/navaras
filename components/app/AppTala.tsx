"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import FeetStage, { stepsOf } from "@/components/FeetStage";
import HandStage from "@/components/HandStage";
import { CHAPU, GATI_BPM, HINDUSTANI, JATIS, ODISSI, READY, SULADI, TATKAR, VOICES, gati, recitesTheka, suladi, useMetronome, type Family, type Voice } from "@/components/Metronome";
import TalaSoon from "@/components/TalaSoon";
import { THEKAS, thekaBpm } from "@/components/theka";
import { APP_ABHYAS } from "@/lib/app/paths";
import { MUSIC_SYSTEMS } from "@/lib/content/music-systems";
import { plainText } from "@/lib/content/plain";
import { Icon } from "./icons";
import { TalaDots, plural } from "./parts";
import TalaRing from "./TalaRing";

type System = "hindustani" | "carnatic" | "odissi";
const SYSTEMS: { value: System; label: string; part: string; drum: "tabla" | "mridangam" | "mardala" }[] = [
  { value: "hindustani", label: "Hindustani", part: "Vibhag", drum: "tabla" },
  { value: "carnatic", label: "Carnatic", part: "Anga", drum: "mridangam" },
  { value: "odissi", label: "Odissi", part: "Bhaga", drum: "mardala" },
];
const SOON = MUSIC_SYSTEMS.filter((m) => !READY.includes(m.value)).map((m) => m.label);

const WIDE = "(min-width: 900px)";
/** Whether there is room for the 3D hands beside the ring. */
const useWide = () =>
  useSyncExternalStore(
    (changed) => {
      const q = matchMedia(WIDE);
      q.addEventListener("change", changed);
      return () => q.removeEventListener("change", changed);
    },
    () => matchMedia(WIDE).matches,
    () => false,
  );

/** The metronome: the website's player (useMetronome) under the app's own screen. */
export default function AppTala() {
  const params = useSearchParams();
  const [system, setSystem] = useState<System>(() => SYSTEMS.find((s) => s.value === params.get("system"))?.value ?? "hindustani");
  const m = useMetronome({ system });
  const { tala, playing, locked, voice, speeds, chosen, speedNow, bpm, lowest, highest } = m;
  /** On a phone the talas open over the screen; on a laptop they are always beside the ring. */
  const [picking, setPicking] = useState(false);
  /** On a phone the 3D hands or feet take the ring's place; on a laptop both always show. */
  const [hands, setHands] = useState(false);
  const wide = useWide();

  const pickSystem = (s: System) => {
    setSystem(s);
    // There is no list to choose from yet, so the phone shows the screen behind it.
    if (!READY.includes(s)) setPicking(false);
  };

  // From Home: the tala that was tapped.
  const asked = useRef(params.get("tala"));
  const { setHIndex, setOdissiIndex, setSuladiIndex } = m;
  useEffect(() => {
    const name = asked.current;
    asked.current = null;
    if (!name) return;
    const find = (list: { name: string }[], set: (i: number) => void) => {
      const i = list.findIndex((t) => t.name === name);
      if (i >= 0) set(i);
    };
    if (system === "hindustani") find(HINDUSTANI, setHIndex);
    else if (system === "odissi") find(ODISSI, setOdissiIndex);
    else find(SULADI, setSuladiIndex);
  }, [system, setHIndex, setOdissiIndex, setSuladiIndex]);

  if (!READY.includes(system)) {
    return (
      <div className="ap-tala" data-soon>
        <section className="ap-tala__play">
          <div className="ap-tala__seg">
            <Systems value={system} onChange={setSystem} disabled={false} />
          </div>
          <TalaSoon system={system} />
        </section>
        <Talas m={m} system={system} onSystem={setSystem} open={false} onClose={() => setPicking(false)} />
      </div>
    );
  }
  if (!tala) return null;
  const sys = SYSTEMS.find((s) => s.value === system)!;
  const n = tala.hands.length;
  const picked = Math.min(m.handBeat, n - 1);
  const jati = JATIS[m.jatiIndex ?? 1];
  const gatiOn = m.gatiParts > 0 && m.gatiIndex !== null;

  const name = system !== "carnatic" || m.family === "chapu" ? tala.name : gatiOn ? `${JATIS[m.gatiIndex!].name} gati` : `${SULADI[m.suladiIndex!].names[m.jatiIndex!]} tala`;
  const about = [
    plural(n, "beat", "beats"),
    ...(system === "carnatic" ? (m.family === "chapu" ? ["Chapu tala"] : gatiOn ? [`${jati.name} jati`] : [`${jati.name} jati ${SULADI[m.suladiIndex!].name}`, tala.symbols!]) : [plural(tala.groups.length, sys.part.toLowerCase(), `${sys.part.toLowerCase()}s`)]),
  ].join(" · ");

  const minutes = m.practisedMs >= 60_000 ? Math.round(m.practisedMs / 60_000) : 0;
  const note = `${APP_ABHYAS}?${new URLSearchParams({ new: "1", tala: name, bpm: String(bpm), ...(minutes > 0 && { minutes: String(minutes) }) })}`;

  const heard: Voice = (recitesTheka(voice) && !m.thekaOn(tala)) || (voice === "sollu" && !m.solluOn) ? "drum" : voice;
  const hear = (v: Voice) => {
    // The recited theka starts at the tempo it was recorded at, where it sounds most natural.
    const natural = recitesTheka(v) && !recitesTheka(voice) ? thekaBpm(tala.name) : null;
    if (natural) m.setLaya(natural);
    m.setVoice(v);
  };
  const steps = voice === "tatkar" && m.thekaOn(tala) && TATKAR[tala.name] ? stepsOf(TATKAR[tala.name]) : null;
  /** The feet dance the tatkar, so they come with its sound, on the talas whose footwork is written. */
  const footwork = system === "hindustani" && Boolean(TATKAR[tala.name]) && Boolean(THEKAS[tala.name]);

  return (
    <div ref={m.root} className="ap-tala" data-hands={hands || undefined}>
      <section className="ap-tala__play">
        <div className="ap-tala__seg">
          <Systems value={system} onChange={setSystem} disabled={locked} />
        </div>
        <div className="ap-tala__head">
          <button type="button" className="ap-tala__name" disabled={locked} aria-expanded={picking} aria-controls="talas" onClick={() => setPicking(true)}>
            <h1>{name}</h1>
            <Icon name="down" size={22} width={2.6} />
            <span>{about}</span>
          </button>
          <Link href={note} className="ap-btn ap-btn--soft ap-btn--small ap-tala__note" aria-label="Note this practice in Abhyas" data-off={playing || undefined}>
            <Icon name="pen" size={18} />
            <span data-short={minutes > 0 || undefined}>{minutes > 0 ? `${minutes} min` : "Note it"}</span>
          </Link>
        </div>

        {/* A phone has room for one at a time; a laptop shows the beats and the 3D view together. */}
        <div className="ap-seg ap-tala__views" role="group" aria-label="Show">
          <button type="button" aria-pressed={!hands} onClick={() => setHands(false)}>
            Beats
          </button>
          <button
            type="button"
            aria-pressed={hands && !steps}
            disabled={locked && Boolean(steps)}
            onClick={() => {
              setHands(true);
              if (steps) hear("drum");
            }}
          >
            3D hands
          </button>
          {footwork && (
            <button
              type="button"
              aria-pressed={hands && Boolean(steps)}
              disabled={locked && !steps}
              onClick={() => {
                setHands(true);
                if (!steps) hear("tatkar");
              }}
            >
              3D feet
            </button>
          )}
        </div>

        <div className="ap-tala__body">
          <div className="ap-tala__stage">
            {footwork && (
              <div className="ap-seg ap-tala__which" role="group" aria-label="Hands or feet">
                <button type="button" aria-pressed={!steps} disabled={locked} onClick={() => steps && hear("drum")}>
                  Hands
                </button>
                <button type="button" aria-pressed={Boolean(steps)} disabled={locked} onClick={() => !steps && hear("tatkar")}>
                  Feet
                </button>
              </div>
            )}
            {!(wide || hands) ? null : steps ? (
              <FeetStage
                steps={steps}
                groups={tala.groups}
                beat={m.bolNow}
                count={m.beat}
                bol={plainText(tala.bols[m.bolNow >= 0 ? m.bolNow : picked])}
                playing={playing}
                beatSeconds={60 / (bpm * m.speed)}
                selected={picked}
                onSelect={m.setHandBeat}
              />
            ) : (
              <HandStage
                system={m.handSystem}
                sectionName={sys.part}
                hands={tala.hands}
                groups={tala.groups}
                marks={tala.marks ?? []}
                beat={m.beat}
                bol={plainText(tala.bols[m.bolNow >= 0 ? m.bolNow : picked])}
                playing={playing}
                beatSeconds={60 / bpm}
                selected={picked}
                onSelect={m.setHandBeat}
              />
            )}
          </div>
          <TalaRing
            tala={tala}
            part={sys.part}
            held={system === "carnatic" ? "," : "ऽ"}
            playing={playing}
            beat={m.beat}
            cycle={m.cycle}
            bolPos={m.bolPos}
            speed={m.speed}
            offBeat={m.offBeat}
            gati={gatiOn ? JATIS[m.gatiIndex!].sollu.split(" ") : null}
            gatiPos={m.gatiPos}
            picked={picked}
            onPick={m.setHandBeat}
            feet={Boolean(steps)}
          />
        </div>

        <p className="ap-tala__line" aria-live="polite">
          {playing ? (
            `Cycle ${m.cycle} · press Stop to change anything`
          ) : m.fixedTempo ? (
            `Gati is practised at a steady ${GATI_BPM} beats a minute`
          ) : system === "odissi" ? (
            // The player's permission to use these strokes comes with this credit.
            <>
              Mardala played by{" "}
              <a href="https://www.youtube.com/@shivshankarmusicpercussion6243" target="_blank" rel="noopener noreferrer">
                Sibasankar Satapathy
              </a>
              , used with permission.{" "}
              <a href="https://www.youtube.com/watch?v=HfApANmK3a0" target="_blank" rel="noopener noreferrer">
                Watch the original
              </a>
            </>
          ) : (
            `Tap a beat to see its ${steps ? "steps" : "hand"}`
          )}
        </p>

        <div className="ap-tala__controls">
          <div className="ap-tempo">
            <button type="button" className="ap-round" aria-label="One beat a minute slower" disabled={locked || m.fixedTempo || bpm <= lowest} onClick={() => m.setBpm(bpm - 1)}>
              <Icon name="minus" size={22} width={2.6} />
            </button>
            <div>
              <span>
                <strong>{bpm}</strong> beats/min · <span lang="hi">लय</span>
              </span>
              <input type="range" min={lowest} max={highest} step={1} value={bpm} disabled={locked || m.fixedTempo} aria-label="Tempo, in beats a minute" onChange={(e) => m.setBpm(Number(e.target.value))} />
            </div>
            <button type="button" className="ap-round" aria-label="One beat a minute faster" disabled={locked || m.fixedTempo || bpm >= highest} onClick={() => m.setBpm(bpm + 1)}>
              <Icon name="plus" size={22} width={2.6} />
            </button>
          </div>

          <Pick
            label={system === "hindustani" ? "Laykari" : "Kala"}
            value={String(chosen.value)}
            shown={m.kalas && !playing ? chosen.label : `${speedNow.label} ${speedNow.value}×`}
            disabled={locked || m.fixedTempo}
            onChange={(v) => m.setSpeed(Number(v))}
          >
            {speeds.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label} · {s.hint}
              </option>
            ))}
          </Pick>
          <button type="button" className="ap-play" aria-pressed={playing} aria-label={playing ? "Stop" : "Play"} onClick={() => (playing ? m.stop() : void m.play())}>
            <Icon name={playing ? "stop" : "play"} size={34} />
          </button>
          <Pick label="Sound" value={heard} shown={VOICES[sys.drum].find((v) => v.value === heard)?.label ?? ""} disabled={locked} onChange={(v) => hear(v as Voice)}>
            {VOICES[sys.drum].map((v) => {
              const soon = (recitesTheka(v.value) && !THEKAS[tala.name]) || (v.value === "sollu" && !m.sollu);
              return (
                <option key={v.value} value={v.value} disabled={soon}>
                  {v.label} · {soon ? "coming soon" : v.hint}
                </option>
              );
            })}
          </Pick>
        </div>
        {m.offBeat && voice !== "hands" && (
          <label className="ap-check">
            <input type="checkbox" checked={m.clapOn} disabled={locked} onChange={(e) => m.setClapOn(e.target.checked)} />
            Clap on every beat
          </label>
        )}
      </section>

      <Talas m={m} system={system} onSystem={pickSystem} open={picking} onClose={() => setPicking(false)} />
    </div>
  );
}

function Systems({ value, onChange, disabled }: { value: System; onChange: (s: System) => void; disabled: boolean }) {
  return (
    <div className="ap-seg" role="group" aria-label="Tradition">
      {SYSTEMS.map((s) => (
        <button key={s.value} type="button" aria-pressed={value === s.value} disabled={disabled} onClick={() => onChange(s.value)}>
          {s.label}
        </button>
      ))}
    </div>
  );
}

/** A button that shows its choice and opens the phone's own list, where each choice says what it is. */
function Pick({ label, value, shown, disabled, onChange, children }: { label: string; value: string; shown: string; disabled: boolean; onChange: (v: string) => void; children: ReactNode }) {
  return (
    <label className="ap-pick" data-disabled={disabled || undefined}>
      <span>{label}</span>
      <strong>{shown}</strong>
      <select value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)}>
        {children}
      </select>
    </label>
  );
}

/** Every tala of the chosen tradition. */
function Talas({ m, system, onSystem, open, onClose }: { m: ReturnType<typeof useMetronome>; system: System; onSystem: (s: System) => void; open: boolean; onClose: () => void }) {
  const box = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!open) return;
    const body = document.body.style;
    const before = body.overflow;
    body.overflow = "hidden";
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", esc);
    box.current?.querySelector('[aria-current="true"]')?.scrollIntoView({ block: "center" });
    return () => {
      body.overflow = before;
      document.removeEventListener("keydown", esc);
    };
  }, [open, onClose]);

  // A laptop's list is always there and scrolls in its own box: the tala in use is kept in sight.
  const chosen = m.tala?.name;
  useEffect(() => {
    if (matchMedia(WIDE).matches) box.current?.querySelector('[aria-current="true"]')?.scrollIntoView({ block: "nearest" });
  }, [system, chosen]);

  const row = (key: string, name: string, sub: string, groups: number[], marks: string[] | undefined, on: boolean, pick: () => void) => (
    <button
      key={key}
      type="button"
      className="ap-talarow"
      aria-current={on || undefined}
      disabled={m.locked}
      onClick={() => {
        pick();
        onClose();
      }}
    >
      <TalaDots groups={groups} marks={marks} size={60} />
      <span>
        <strong>{name}</strong>
        <small>{sub}</small>
      </span>
      {on && <Icon name="check" size={22} width={2.6} />}
    </button>
  );
  const beats = (groups: number[]) => `${plural(groups.reduce((a, b) => a + b, 0), "beat", "beats")}${groups.length > 1 ? ` · ${groups.join(" + ")}` : ""}`;
  const jati = m.jatiIndex ?? 1;
  const count = (k: number) => Array.from({ length: k }, (_, i) => String(i + 1));

  return (
    <aside ref={box} id="talas" className="ap-talas" data-open={open || undefined} aria-label="Talas">
      <header>
        <h2>Choose a tala</h2>
        <button type="button" className="ap-round ap-round--clear" aria-label="Close" onClick={onClose}>
          <Icon name="close" size={22} width={2.4} />
        </button>
      </header>
      <Systems value={system} onChange={onSystem} disabled={m.locked} />
      {system === "carnatic" && (
        <div className="ap-talas__kinds">
          <div className="ap-chips" role="group" aria-label="Tala family">
            {(
              [
                ["suladi", "Suladi"],
                ["chapu", "Chapu"],
                ["gati", "Gati"],
              ] as [Family, string][]
            ).map(([v, label]) => (
              <button key={v} type="button" aria-pressed={m.family === v} disabled={m.locked} onClick={() => m.setFamily(v)}>
                {label}
              </button>
            ))}
          </div>
          {m.family !== "chapu" && (
            <label className="ap-jati">
              Jati
              <select value={jati} disabled={m.locked} onChange={(e) => m.setJatiIndex(Number(e.target.value))}>
                {JATIS.map((j, i) => (
                  <option key={j.name} value={i}>
                    {j.name} · Laghu of {j.count}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      )}
      <div className="ap-talas__list">
        {system === "hindustani" && HINDUSTANI.map((t, i) => row(t.name, t.name, beats(t.groups), t.groups, t.marks, i === m.hIndex, () => m.setHIndex(i)))}
        {system === "odissi" && READY.includes("odissi") && ODISSI.map((t, i) => row(t.name, t.name, beats(t.groups), t.groups, t.marks, i === m.odissiIndex, () => m.setOdissiIndex(i)))}
        {system === "carnatic" && m.family === "chapu" && CHAPU.map((t, i) => row(t.name, t.name, beats(t.groups), t.groups, ["1"], i === m.chapuIndex, () => m.setChapuIndex(i)))}
        {system === "carnatic" &&
          m.family === "suladi" &&
          SULADI.map((t, i) => {
            const x = suladi(i, jati);
            return row(t.name, `${t.name} · ${t.names[jati]}`, `${beats(x.groups)} · ${x.symbols}`, x.groups, count(x.groups.length), i === m.suladiIndex, () => m.setSuladiIndex(i));
          })}
        {system === "carnatic" &&
          m.family === "gati" &&
          JATIS.map((j, i) => row(j.name, `${j.name} gati`, `${j.count} in each beat · ${plainText(j.sollu)}`, gati(jati, i).groups, ["1"], i === m.gatiIndex, () => m.setGatiIndex(i)))}
        <p>Coming soon: {SOON.slice(0, -1).join(", ")} and {SOON.at(-1)}</p>
      </div>
    </aside>
  );
}
