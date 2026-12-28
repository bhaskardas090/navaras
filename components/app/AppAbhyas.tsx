"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useLearner } from "@/components/hub/LearnerProvider";
import { APP_ABHYAS, APP_TALA, appLogin } from "@/lib/app/paths";
import { abhyas } from "@/lib/learner/abhyas-client";
import { FEELINGS, LIMITS, byDay, duration, journalStats, shift, today, type Entry, type EntryInput } from "@/lib/learner/journal";
import { Icon } from "./icons";
import { useJournal } from "./Journal";
import { Notice, Pager, Week, dateOf, longDay } from "./parts";

const QUICK = [15, 30, 45, 60];
/** Entries on each page of the list. */
const PAGE = 5;

/** The latest day, from today back, with nothing noted: the journal keeps one entry a day. */
function freeDay(entries: Entry[]) {
  const taken = new Set(entries.map((e) => e.date));
  let day = today();
  for (let i = 0; i < 400 && taken.has(day); i++) day = shift(day, -1);
  return day;
}

/**
 * The practice journal. On a phone adding or editing opens over the whole screen; on a laptop the
 * form is always at the side. ?new=1 opens a new entry, with the metronome's tala, tempo and minutes
 * when it comes from there; ?edit=<id> opens an old one.
 */
export default function AppAbhyas() {
  const { ready, learner } = useLearner();
  const { entries, error, reload, put, drop } = useJournal();
  const params = useSearchParams();
  const router = useRouter();
  const [page, setPage] = useState(0);
  /** Counts the entries saved here, so that the form at the side starts afresh after each. */
  const [saved, setSaved] = useState(0);

  const close = useCallback(() => router.replace(APP_ABHYAS, { scroll: false }), [router]);
  if (!ready) return <div className="ap-page" aria-busy="true" />;
  if (!learner) return <Start next={`${APP_ABHYAS}${params.size ? `?${params}` : ""}`} />;

  const list = entries ?? [];
  const editing = list.find((e) => e.id === params.get("edit"));
  const open = Boolean(editing) || params.has("new");
  const stats = journalStats(list);
  const week = shift(today(), -6);
  const weekDays = [...byDay(list).keys()].filter((d) => d >= week && d <= today()).length;

  const fresh = (): EntryInput => {
    const tala = (params.get("tala") ?? "").slice(0, 80);
    const bpm = Math.round(Number(params.get("bpm")) || 0);
    const minutes = Math.round(Number(params.get("minutes")) || 0);
    return {
      date: freeDay(list),
      minutes: minutes > 0 ? Math.min(LIMITS.minutes, minutes) : 30,
      feel: 0,
      notes: tala ? `${tala} with the metronome${bpm > 0 && bpm <= 400 ? ` at ${bpm} beats a minute` : ""}. ` : "",
      next: "",
    };
  };

  return (
    <div className="ap-page ap-abhyas" data-list={list.length > 0 || undefined}>
      <h1 className="ap-title">
        Abhyas{" "}
        <span lang="sa" className="ap-dev">
          अभ्यास
        </span>
      </h1>
      <div className="ap-abhyas__cols">
        <div className="ap-abhyas__main">
          <section className="ap-streak" aria-busy={!entries}>
            <div className="ap-streak__days">
              <strong>{entries ? stats.streak : "–"}</strong>
              <span>
                {stats.streak === 1 ? "day in a row." : "days in a row."}
                <br />
                {stats.streak ? "Keep it going." : "Start today."}
              </span>
            </div>
            <Week entries={list} height={48} />
            <div className="ap-streak__sum">
              <span>{weekDays} of 7 days practised</span>
              <span>{duration(stats.total)} in all</span>
            </div>
            <Link href={`${APP_ABHYAS}?new=1`} scroll={false} className="ap-btn ap-btn--big ap-streak__add">
              <Icon name="plus" size={20} />
              {list[0]?.date === today() ? "Add practice" : "Add today’s practice"}
            </Link>
          </section>

          {error ? (
            <Notice title={error}>
              <button type="button" className="ap-btn ap-btn--soft" onClick={reload}>
                Try again
              </button>
            </Notice>
          ) : !entries ? (
            [0, 1, 2].map((i) => <span key={i} className="ap-skel" style={{ height: 116 }} />)
          ) : !list.length ? (
            <Notice title="Your first entry">
              <span>Write down what you practised today, even if it was only ten minutes of footwork. Small, steady practice is what Abhyas means.</span>
            </Notice>
          ) : (
            <Entries list={list} page={page} onPage={setPage} />
          )}
        </div>

        {entries && (
          <EntryForm
            key={editing ? editing.id : `new-${saved}-${params.get("tala") ?? ""}`}
            entry={editing}
            initial={editing ?? fresh()}
            entries={list}
            open={open}
            onClose={close}
            onSaved={(e) => {
              put(e);
              // Its place in the list, newest first, so the page it is on is the one shown.
              setPage(Math.floor(list.filter((x) => x.id !== e.id && x.date > e.date).length / PAGE));
              setSaved((n) => n + 1);
              close();
            }}
            onDeleted={(id) => {
              drop(id);
              close();
            }}
          />
        )}
      </div>
    </div>
  );
}

/** One page of entries at a time. Only this list scrolls; the rest of the screen stays in place. */
function Entries({ list, page, onPage }: { list: Entry[]; page: number; onPage: (page: number) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const pages = Math.ceil(list.length / PAGE);
  // The last page goes when its only entry is deleted.
  const at = Math.min(page, pages - 1);
  const from = at * PAGE;

  useEffect(() => {
    box.current?.scrollTo(0, 0);
  }, [at]);

  return (
    <section className="ap-entries" aria-labelledby="ap-entries">
      <header>
        <h2 id="ap-entries">Your entries</h2>
        <span aria-live="polite">{pages > 1 ? `${from + 1}–${Math.min(from + PAGE, list.length)} of ${list.length}` : list.length}</span>
      </header>
      <div ref={box} className="ap-entries__list" tabIndex={0} role="group" aria-labelledby="ap-entries">
        {list.slice(from, from + PAGE).map((e) => (
          <EntryCard key={e.id} e={e} href={`${APP_ABHYAS}?edit=${e.id}`} />
        ))}
      </div>
      <Pager at={at} pages={pages} onPage={onPage} label="Pages of entries" back="Newer" next="Older" />
    </section>
  );
}

function EntryCard({ e, href }: { e: Entry; href?: string }) {
  const d = dateOf(e.date);
  return (
    <article className="ap-entry">
      <div className="ap-entry__day">
        <strong>{d.getDate()}</strong>
        <span>{d.toLocaleDateString("en-IN", { weekday: "short" })}</span>
        <small>{d.toLocaleDateString("en-IN", { month: "short" })}</small>
      </div>
      <div className="ap-entry__text">
        <span className="ap-entry__meta">
          {duration(e.minutes)} {e.feel > 0 && <b>{FEELINGS[e.feel - 1]}</b>}
        </span>
        {e.notes && <p>{e.notes}</p>}
        {e.next && (
          <p>
            <strong>Next time:</strong> {e.next}
          </p>
        )}
      </div>
      {href && (
        <Link href={href} scroll={false} className="ap-entry__edit" aria-label={`Edit the entry for ${longDay(e.date)}`}>
          <Icon name="pen" size={18} />
        </Link>
      )}
    </article>
  );
}

function EntryForm({
  entry,
  initial,
  entries,
  open,
  onClose,
  onSaved,
  onDeleted,
}: {
  entry?: Entry;
  initial: EntryInput;
  entries: Entry[];
  open: boolean;
  onClose: () => void;
  onSaved: (e: Entry) => void;
  onDeleted: (id: string) => void;
}) {
  const [d, setD] = useState<EntryInput>(() => ({ date: initial.date, minutes: initial.minutes, feel: initial.feel, notes: initial.notes, next: initial.next }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const ask = useRef<HTMLDialogElement>(null);
  const set = <K extends keyof EntryInput>(k: K, v: EntryInput[K]) => setD((p) => ({ ...p, [k]: v }));
  const minutes = (v: number) => set("minutes", Math.max(1, Math.min(LIMITS.minutes, v)));
  /** Another entry on the chosen day: the journal keeps one a day. */
  const clash = entries.find((e) => e.date === d.date && e.id !== entry?.id);

  // Over a phone's whole screen, the page behind stays still. A laptop's form is beside it.
  useEffect(() => {
    if (!open || matchMedia("(min-width: 900px)").matches) return;
    const body = document.body.style;
    const before = body.overflow;
    body.overflow = "hidden";
    return () => {
      body.overflow = before;
    };
  }, [open]);

  const run = async (work: () => Promise<void>) => {
    setError("");
    setBusy(true);
    try {
      await work();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };
  const save = (ev: React.FormEvent) => {
    ev.preventDefault();
    if (clash) return;
    if (!d.feel) return setError("Choose how your practice went.");
    void run(async () => onSaved(entry ? await abhyas.save(entry.id, d) : await abhyas.add(d)));
  };

  return (
    <form className="ap-form" data-open={open || undefined} onSubmit={save} aria-label={entry ? "Edit entry" : "New entry"}>
      <header>
        <div>
          <h2>{entry ? "Edit practice" : d.date === today() ? "Today’s practice" : "Add practice"}</h2>
          <label className="ap-form__day">
            <span>{longDay(d.date)}</span>
            <Icon name="down" size={16} width={2.6} />
            <input type="date" aria-label="The day you practised" value={d.date} max={today()} required onChange={(e) => e.target.value && set("date", e.target.value)} onClick={(e) => e.currentTarget.showPicker?.()} />
          </label>
        </div>
        <button type="button" className="ap-round ap-round--clear" data-close="" aria-label="Close without saving" onClick={onClose}>
          <Icon name="close" size={22} width={2.4} />
        </button>
      </header>

      <div className="ap-form__body">
        {clash && (
          <div className="ap-notice" role="alert">
            <span>
              You’ve already noted {duration(clash.minutes)} for this day. Each day has one entry, so add to that one, or pick another day.
            </span>
            <Link href={`${APP_ABHYAS}?edit=${clash.id}`} replace scroll={false} className="ap-btn ap-btn--soft">
              Edit that entry
            </Link>
          </div>
        )}
        <div>
          <div className="ap-minutes">
            <button type="button" className="ap-round" aria-label="5 minutes less" onClick={() => minutes(d.minutes - 5)}>
              <Icon name="minus" size={22} width={2.6} />
            </button>
            <label>
              <input type="number" inputMode="numeric" min={1} max={LIMITS.minutes} required value={d.minutes || ""} onChange={(e) => set("minutes", Math.min(LIMITS.minutes, Math.round(Number(e.target.value)) || 0))} />
              <span>minutes practised</span>
            </label>
            <button type="button" className="ap-round" aria-label="5 minutes more" onClick={() => minutes(d.minutes + 5)}>
              <Icon name="plus" size={22} width={2.6} />
            </button>
          </div>
          <div className="ap-chips ap-chips--four" role="group" aria-label="Quick choices, in minutes">
            {QUICK.map((q) => (
              <button key={q} type="button" aria-pressed={d.minutes === q} onClick={() => set("minutes", q)}>
                {q}
              </button>
            ))}
          </div>
        </div>
        <div>
          <span id="ap-feel" className="ap-label">
            How did it go?
          </span>
          <div className="ap-chips ap-chips--gold" role="group" aria-labelledby="ap-feel">
            {FEELINGS.map((f, i) => (
              <button key={f} type="button" aria-pressed={d.feel === i + 1} onClick={() => set("feel", i + 1)}>
                {f}
              </button>
            ))}
          </div>
        </div>
        <label>
          <span className="ap-label">What did you practise?</span>
          <textarea rows={3} required maxLength={LIMITS.notes} value={d.notes} placeholder="Warm-up, footwork in three speeds, then the first half of my new piece" onChange={(e) => set("notes", e.target.value)} />
        </label>
        <label>
          <span className="ap-label">What to work on next time</span>
          <textarea rows={2} required maxLength={LIMITS.next} value={d.next} placeholder="Practise the ending slowly, then at full speed" onChange={(e) => set("next", e.target.value)} />
        </label>
        {entry && (
          <button type="button" className="ap-form__delete" disabled={busy} onClick={() => ask.current?.showModal()}>
            <Icon name="trash" size={18} />
            Delete this entry
          </button>
        )}
      </div>

      <div className="ap-foot">
        {error && (
          <p role="alert" className="ap-error">
            {error}
          </p>
        )}
        <button type="submit" className="ap-btn ap-btn--big" disabled={busy || Boolean(clash)}>
          {busy ? "Saving…" : entry ? "Save changes" : "Save"}
        </button>
        {entry && (
          <button type="button" className="ap-btn ap-btn--big ap-btn--soft ap-form__cancel" onClick={onClose}>
            Cancel
          </button>
        )}
      </div>

      {entry && (
        <dialog ref={ask} className="ap-ask" aria-labelledby="ap-ask">
          <h2 id="ap-ask">Delete this entry?</h2>
          <p>
            {longDay(entry.date)}, {duration(entry.minutes)}. It will be removed from your journal, your streak and your totals. This can’t be undone.
          </p>
          <button
            type="button"
            className="ap-btn ap-btn--big ap-btn--soft"
            onClick={() => {
              ask.current?.close();
              void run(async () => {
                await abhyas.remove(entry.id);
                onDeleted(entry.id);
              });
            }}
          >
            Yes, delete it
          </button>
          <button type="button" className="ap-btn ap-btn--big" autoFocus onClick={() => ask.current?.close()}>
            Keep it
          </button>
        </dialog>
      )}
    </form>
  );
}

/** Before logging in: what the journal is, and what an entry looks like. */
function Start({ next }: { next: string }) {
  return (
    <div className="ap-page ap-start">
      <div>
        <span lang="sa" className="ap-dev">
          अभ्यास
        </span>
        <h1 className="ap-title">Your practice journal</h1>
        <p className="ap-quiet">
          For every dancer, in any style. Write down what you practised each day, how it went and what to work on next, and watch your streak grow. It’s free, and only you can see it.
        </p>
        <div className="ap-start__go">
          <Link href={appLogin(next)} className="ap-btn ap-btn--big">
            Log in to start
          </Link>
          <Link href={APP_TALA} className="ap-btn ap-btn--big ap-btn--soft">
            Open the metronome
          </Link>
        </div>
      </div>
      <section className="ap-streak" aria-label="An example entry">
        <strong>An example entry</strong>
        <EntryCard
          e={{
            id: "example",
            date: today(),
            minutes: 45,
            feel: 4,
            notes: "Warm-up and stretching, footwork in three speeds, then the first half of my new piece. The ending still feels rushed.",
            next: "Practise the ending slowly, then at full speed.",
            created: 0,
            updated: 0,
          }}
        />
        <span>One entry a day is all it takes.</span>
      </section>
    </div>
  );
}
