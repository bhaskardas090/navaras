"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { APP_CLASS, TEACH_FILES, teachClass, teachStudent, teachSyllabus } from "@/lib/app/paths";
import { today } from "@/lib/learner/journal";
import { portal } from "@/lib/portal/client";
import { KINDS, KIND_NAMES, LIMITS, hasRecording, isComing, meetLink, syllabusProgress, taughtOn, type Kind, type Portal, type PortalClass, type Student, type Syllabus } from "@/lib/portal/types";
import { Icon } from "../icons";
import { Bar, Notice, plural } from "../parts";
import { usePortal } from "./Portal";
import { StudentHome } from "./StudentScreens";
import { ClassRow, Files, For, Kinds, Lost, Me, Months, Screen, dayName, dayOf, hourOf, monthOf, shortDay } from "./shared";

type Data = Extract<Portal, { role: "teacher" }>;

/** My class: the teacher's students, or a student's own classes. */
export default function ClassHome() {
  const { data } = usePortal();
  return data?.role === "student" ? <For role="student">{(d) => <StudentHome data={d} />}</For> : <For role="teacher">{(d) => <TeacherHome data={d} />}</For>;
}

function TeacherHome({ data }: { data: Data }) {
  const { students, classes, syllabi } = data;
  const [month, setMonth] = useState(classes[0] ? monthOf(classes[0].date) : "");
  const add = useRef<HTMLDialogElement>(null);
  const nameOf = (id: string) => students.find((s) => s.id === id)?.name;
  const list = classes.filter((c) => !month || monthOf(c.date) === month);

  return (
    <div className="ap-page ap-class">
      <header className="ap-class__top">
        <div>
          <h1 className="ap-title">My students</h1>
          <span className="ap-quiet">Only you see this</span>
        </div>
        <Me />
      </header>

      <div className="ap-class__go">
        {students.length > 0 && (
          <Link href={teachSyllabus()} className="ap-btn">
            <Icon name="list" size={20} />
            Upload a syllabus
          </Link>
        )}
        <Link href={TEACH_FILES} className="ap-btn ap-btn--soft">
          <Icon name="file" size={20} />
          My files
        </Link>
      </div>

      <div className="ap-class__cols">
        <section>
          <header className="ap-class__row">
            <h2>{students.length ? plural(students.length, "student", "students") : "Students"}</h2>
            <button type="button" className="ap-btn ap-btn--soft ap-btn--small" onClick={() => add.current?.showModal()}>
              <Icon name="plus" size={18} />
              Add a student
            </button>
          </header>
          {students.length ? (
            <div className="ap-rows">
              {students.map((s) => {
                const plan = syllabi[s.id];
                const st = plan && syllabusProgress(plan, classes.filter((c) => c.students.includes(s.id)));
                return (
                  <Link key={s.id} href={teachStudent(s.id)}>
                    <span>
                      <strong>{s.name}</strong>
                      <small>{!plan ? "No syllabus yet" : st!.total ? `${st!.learnt} of ${plural(st!.total, "topic", "topics")} learnt` : plan.title}</small>
                    </span>
                    <Icon name="next" size={18} />
                  </Link>
                );
              })}
            </div>
          ) : (
            <Notice title="Add your first student">
              <span>Use the email they log in to Google with. They’ll see My class the next time they open the app.</span>
            </Notice>
          )}
        </section>

        {students.length > 0 && (
          <section className="ap-class__list">
            <h2>Classes</h2>
            {classes.length ? (
              <>
                <Months classes={classes} month={month} onMonth={setMonth} />
                <div className="ap-classrows">
                  {list.map((c) => (
                    <ClassRow key={c.id} href={teachClass({ id: c.id })} date={c.date} title={c.title} note={c.students.length === 1 ? (nameOf(c.students[0]) ?? "1 student") : plural(c.students.length, "student", "students")} tag={hasRecording(c) ? undefined : "No recording yet"} />
                  ))}
                  {!list.length && <span className="ap-quiet">No classes in this month.</span>}
                </div>
              </>
            ) : (
              <Notice title="No classes yet">
                <span>Open a student to add a class, with its recording, notes and homework.</span>
              </Notice>
            )}
          </section>
        )}
      </div>

      <AddStudent box={add} />
    </div>
  );
}

function AddStudent({ box }: { box: React.RefObject<HTMLDialogElement | null> }) {
  const { reload } = usePortal();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await portal.addStudent(name, email);
      await reload();
      setName("");
      setEmail("");
      box.current?.close();
    } catch (err) {
      setError((err as Error).message);
    }
    setBusy(false);
  };

  return (
    <dialog ref={box} className="ap-ask" aria-labelledby="ap-add" onCancel={(e) => busy && e.preventDefault()}>
      <h2 id="ap-add">Add a student</h2>
      <form onSubmit={(e) => void save(e)}>
        <label>
          <span className="ap-label">Name</span>
          <input type="text" autoComplete="off" required maxLength={LIMITS.name} value={name} disabled={busy} onChange={(e) => setName(e.target.value)} />
        </label>
        <label>
          <span className="ap-label">Email they log in with</span>
          <input type="email" inputMode="email" autoComplete="off" autoCapitalize="none" spellCheck={false} required value={email} disabled={busy} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <p>It must be the email of their Google account. No message is sent to them, so let them know they can log in.</p>
        {error && (
          <p role="alert" className="ap-error">
            {error}
          </p>
        )}
        <button type="submit" className="ap-btn ap-btn--big" disabled={busy}>
          {busy ? "Adding…" : "Add student"}
        </button>
        <button type="button" className="ap-btn ap-btn--big ap-btn--soft" disabled={busy} onClick={() => box.current?.close()}>
          Cancel
        </button>
      </form>
    </dialog>
  );
}

/** One student: their syllabus, their classes and how the homework went. */
export function TeachStudent() {
  const params = useSearchParams();
  const id = params.get("id");
  return (
    <For role="teacher">
      {(data) => {
        const s = data.students.find((x) => x.id === id);
        return s ? <One key={s.id} s={s} data={data} at={params.get("month") ?? ""} /> : <Lost what="That student" back={APP_CLASS} />;
      }}
    </For>
  );
}

const homeworkOf = (s: Student, c: PortalClass) => {
  const done = c.homework.filter((h) => s.done[c.id]?.includes(h)).length;
  return [hasRecording(c) && (s.watched[c.id] ? "Opened the recording" : "Not watched yet"), c.homework.length > 0 && `homework ${done} of ${c.homework.length} done`]
    .filter(Boolean)
    .map((x, i) => (i ? x : String(x)[0].toUpperCase() + String(x).slice(1)))
    .join(", ");
};

/** The student's topics to tick as they are done, and a box to add more. Every tick is saved at once. */
function Plan({ s, plan, classes }: { s: Student; plan?: Syllabus; classes: PortalClass[] }) {
  const { mark, reload, error: unsaved } = usePortal();
  const topics = plan?.topics ?? [];
  const [kind, setKind] = useState<Kind>(() => KINDS.find((k) => topics.some((t) => t.kind === k)) ?? KINDS[0]);
  const [adding, setAdding] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const st = plan && syllabusProgress(plan, classes);
  const shown = topics.filter((t) => t.kind === kind);

  const add = async () => {
    setBusy(true);
    setError("");
    try {
      await portal.addTopics(s.id, kind, adding.split("\n"));
      setAdding("");
      await reload();
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(false);
  };

  return (
    <>
      {st && st.total > 0 && (
        <>
          <Bar pct={st.pct} label="Topics learnt" />
          <span className="ap-quiet">
            {st.learnt} of {plural(st.total, "topic", "topics")} done. Tick each one when it’s done.
          </span>
        </>
      )}
      <Kinds kind={kind} onKind={setKind} />
      {shown.length > 0 && (
        <div className="ap-todo">
          {shown.map((t) => {
            const day = taughtOn(t.name, classes);
            return (
              <label key={t.id}>
                <input type="checkbox" checked={t.learnt || Boolean(day)} disabled={Boolean(day)} onChange={(e) => mark(s.id, t.id, e.target.checked)} />
                <span aria-hidden="true">
                  <Icon name="check" size={17} width={3.2} />
                </span>
                <span>
                  {t.name}
                  {day && <small>Taught {shortDay(day)}</small>}
                </span>
              </label>
            );
          })}
        </div>
      )}
      {unsaved && (
        <p role="alert" className="ap-error">
          {unsaved}
        </p>
      )}
      <label>
        <span className="ap-label">Add {KIND_NAMES[kind].toLowerCase()} topics</span>
        <textarea rows={2} value={adding} placeholder="One on each line" onChange={(e) => setAdding(e.target.value)} />
      </label>
      {error && (
        <p role="alert" className="ap-error">
          {error}
        </p>
      )}
      <button type="button" className="ap-btn ap-btn--soft ap-btn--small" disabled={busy || !adding.trim()} onClick={() => void add()}>
        <Icon name="plus" size={18} />
        {busy ? "Adding…" : "Add to the syllabus"}
      </button>
    </>
  );
}

/** The student's next class: when it is, and the Google Meet link they join with. */
function Next({ s }: { s: Student }) {
  const { reload } = usePortal();
  const now = isComing(s.next) ? s.next : null;
  const first = s.name.split(" ")[0];
  const [changing, setChanging] = useState(false);
  const [day, setDay] = useState("");
  const [time, setTime] = useState("");
  // The same Meet link is often used again, so the last one stays in the box.
  const [link, setLink] = useState(s.next?.link ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const wrong = Boolean(link.trim()) && !meetLink(link);

  const save = async (next: Student["next"]) => {
    setBusy(true);
    setError("");
    try {
      await portal.setNext(s.id, next);
      await reload();
      setChanging(false);
      setDay("");
      setTime("");
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(false);
  };
  const change = () => {
    if (!now) return;
    setDay(dayOf(now.at));
    setTime(new Date(now.at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }));
    setLink(now.link);
    setError("");
    setChanging(true);
  };

  return (
    <section className="ap-panel">
      <div>
        <h2>Next class</h2>
        <span className="ap-quiet">{now ? `${first} sees this in My class, with a button to join.` : `${first} will see it in My class, with a button to join.`}</span>
      </div>
      {now && !changing ? (
        <>
          <div className="ap-next__set">
            <strong>
              {dayName(now.at)}, {hourOf(now.at)}
            </strong>
            <a href={now.link} target="_blank" rel="noopener noreferrer">
              {now.link.replace("https://", "")}
            </a>
          </div>
          <div className="ap-next__do">
            <button type="button" className="ap-btn ap-btn--soft ap-btn--small" disabled={busy} onClick={change}>
              <Icon name="pen" size={18} />
              Change
            </button>
            <button type="button" className="ap-form__delete" disabled={busy} onClick={() => confirm(`Remove this class? ${first} will no longer see it.`) && void save(null)}>
              <Icon name="trash" size={18} />
              Remove
            </button>
          </div>
        </>
      ) : (
        <form
          className="ap-next__form"
          onSubmit={(e) => {
            e.preventDefault();
            void save({ at: new Date(`${day}T${time}`).getTime(), link });
          }}
        >
          <div className="ap-next__when">
            <label>
              <span className="ap-label">Day</span>
              <input type="date" required min={today()} value={day} onChange={(e) => setDay(e.target.value)} />
            </label>
            <label>
              <span className="ap-label">Time</span>
              <input type="time" required value={time} onChange={(e) => setTime(e.target.value)} />
            </label>
          </div>
          <label>
            <span className="ap-label">Google Meet link</span>
            <input type="text" inputMode="url" required autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={LIMITS.link} value={link} placeholder="Paste the link here" aria-invalid={wrong || undefined} onChange={(e) => setLink(e.target.value)} />
          </label>
          {wrong && <span className="ap-error">That isn’t a Google Meet link. Copy it from Google Meet and paste it here.</span>}
          <div className="ap-next__do">
            <button type="submit" className="ap-btn ap-btn--small" disabled={busy || wrong}>
              {busy ? "Saving…" : "Save next class"}
            </button>
            {changing && (
              <button type="button" className="ap-btn ap-btn--soft ap-btn--small" disabled={busy} onClick={() => setChanging(false)}>
                Cancel
              </button>
            )}
          </div>
        </form>
      )}
      {error && (
        <p role="alert" className="ap-error">
          {error}
        </p>
      )}
    </section>
  );
}

function One({ s, data, at }: { s: Student; data: Data; at: string }) {
  const router = useRouter();
  const { reload } = usePortal();
  const classes = data.classes.filter((c) => c.students.includes(s.id));
  const plan = data.syllabi[s.id];
  const [month, setMonth] = useState(() => (classes.some((c) => monthOf(c.date) === at) ? at : classes[0] ? monthOf(classes[0].date) : ""));
  const [name, setName] = useState(s.name);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const ask = useRef<HTMLDialogElement>(null);
  const clean = name.trim().replace(/\s+/g, " ");

  const run = async (work: () => Promise<unknown>, then?: () => void) => {
    setBusy(true);
    setError("");
    try {
      await work();
      await reload();
      then?.();
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(false);
  };

  return (
    <Screen
      title={s.name}
      sub={s.email}
      back={APP_CLASS}
      foot={
        <Link href={teachClass({ student: s.id })} className="ap-btn ap-btn--big">
          <Icon name="up" size={20} />
          Add a class for {s.name.split(" ")[0]}
        </Link>
      }
    >
      <div className="ap-class__cols ap-class__cols--one">
        <div className="ap-class__col">
          <Next s={s} />
          <section className="ap-panel">
            <div>
              <h2>Syllabus</h2>
              <span className="ap-quiet">{plan ? plan.title : "No syllabus yet. Add topics here, or upload one."}</span>
            </div>
            <Plan s={s} plan={plan} classes={classes} />
            {plan && <Files files={plan.files} />}
            <Link href={teachSyllabus({ student: s.id })} className="ap-btn ap-btn--soft ap-btn--small">
              <Icon name={plan ? "pen" : "up"} size={18} />
              {plan ? "Change the syllabus" : "Upload a syllabus"}
            </Link>
          </section>
          <section className="ap-panel ap-class__last">
            <h2>
              <label htmlFor="ap-student">Name</label>
            </h2>
            <form
              className="ap-name"
              onSubmit={(e) => {
                e.preventDefault();
                void run(() => portal.renameStudent(s.id, clean));
              }}
            >
              <input id="ap-student" type="text" autoComplete="off" required maxLength={LIMITS.name} value={name} onChange={(e) => setName(e.target.value)} />
              <button type="submit" className="ap-btn" disabled={busy || !clean || clean === s.name}>
                Save
              </button>
            </form>
            {error && (
              <p role="alert" className="ap-error">
                {error}
              </p>
            )}
            <button type="button" className="ap-form__delete" disabled={busy} onClick={() => ask.current?.showModal()}>
              <Icon name="trash" size={18} />
              Remove this student
            </button>
          </section>
        </div>
        <section className="ap-class__col ap-class__list">
          <h2>Classes</h2>
          {classes.length ? (
            <>
              <Months classes={classes} month={month} onMonth={setMonth} />
              <div className="ap-classrows">
                {classes
                  .filter((c) => !month || monthOf(c.date) === month)
                  .map((c) => (
                    <ClassRow key={c.id} href={teachClass({ id: c.id, student: s.id })} date={c.date} title={c.title} note={homeworkOf(s, c) || "Nothing added yet"} tag={hasRecording(c) ? undefined : "No recording yet"} />
                  ))}
              </div>
            </>
          ) : (
            <span className="ap-quiet">No classes yet</span>
          )}
        </section>
      </div>
      <dialog ref={ask} className="ap-ask" aria-labelledby="ap-remove">
        <h2 id="ap-remove">Remove {s.name}?</h2>
        <p>
          <strong>{s.email}</strong> They will no longer see My class. Their syllabus, notes written only to them and homework ticks will be deleted. This can’t be undone. Their Navaras login and practice journal stay.
        </p>
        <button
          type="button"
          className="ap-btn ap-btn--big ap-btn--soft"
          onClick={() => {
            ask.current?.close();
            void run(
              () => portal.removeStudent(s.id),
              () => router.replace(APP_CLASS),
            );
          }}
        >
          Yes, remove them
        </button>
        <button type="button" className="ap-btn ap-btn--big" autoFocus onClick={() => ask.current?.close()}>
          Keep them
        </button>
      </dialog>
    </Screen>
  );
}
