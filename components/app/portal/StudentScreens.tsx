"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { APP_CLASS, APP_CLASS_ALL, APP_CLASS_SYLLABUS, appClass } from "@/lib/app/paths";
import { KINDS, TEACHER, hasRecording, isComing, isVideo, syllabusProgress, taughtOn, type Kind, type Portal, type StudentClass, type Syllabus } from "@/lib/portal/types";
import { Icon } from "../icons";
import { Bar, Notice, longDay, plural } from "../parts";
import { usePortal } from "./Portal";
import { ClassRow, For, Kinds, Lost, Me, MediaTabs, Months, Screen, dayName, hourOf, monthOf, shortDay } from "./shared";

type Data = Extract<Portal, { role: "student" }>;

/** What a class has, in a few words. */
const holds = (c: StudentClass) => {
  const has = [hasRecording(c) && "Recording", (c.topics.some((t) => t.notes) || c.files.some((f) => !isVideo(f))) && "Notes", c.theory.length > 0 && "Theory", c.homework.length > 0 && "Homework"].filter(Boolean) as string[];
  return has.length ? has.map((h, i) => (i ? h.toLowerCase() : h)).join(", ") : "Nothing added yet";
};

export function StudentHome({ data }: { data: Data }) {
  const { classes, syllabus, next } = data;
  const last = classes[0];
  const st = syllabus && syllabusProgress(syllabus, classes);
  return (
    <div className="ap-page ap-class">
      <header className="ap-class__top">
        <div>
          <h1 className="ap-title">My class</h1>
          <span className="ap-quiet">with {TEACHER}</span>
        </div>
        <Me />
      </header>

      {isComing(next) && (
        <section className="ap-streak">
          <div>
            <span>Next class</span>
            <h2 className="ap-class__name">{dayName(next.at)}</h2>
            <span>{hourOf(next.at)}, on Google Meet</span>
          </div>
          <a href={next.link} target="_blank" rel="noopener noreferrer" className="ap-btn ap-btn--big">
            <Icon name="video" size={21} />
            Join the class
          </a>
        </section>
      )}

      {last ? (
        <div className="ap-class__cols">
          <section className="ap-streak">
            <div>
              <span>Last class</span>
              <h2 className="ap-class__name">{last.title}</h2>
              <span>{longDay(last.date)}</span>
            </div>
            {last.topics.some((t) => t.name) && (
              <ul className="ap-ticks">
                {last.topics
                  .filter((t) => t.name)
                  .map((t, i) => (
                    <li key={i}>
                      <Icon name="check" size={18} width={2.6} />
                      {t.name}
                    </li>
                  ))}
              </ul>
            )}
            <Link href={appClass(last.id)} className="ap-btn ap-btn--big">
              {hasRecording(last) ? "Recording and notes" : "Open this class"}
            </Link>
          </section>
          <Homework c={last} done={data.done[last.id]} />
        </div>
      ) : (
        <Notice title={`Welcome, ${data.name.split(" ")[0]}`}>
          <span>
            {TEACHER} will add your class recordings here, with what was taught, notes and homework{syllabus ? "." : ", and your syllabus."}
          </span>
        </Notice>
      )}

      <div className="ap-rows ap-rows--icons">
        {syllabus && st && (
          <Link href={APP_CLASS_SYLLABUS}>
            <Icon name="list" size={23} />
            <span>
              <strong>My syllabus</strong>
              <small>{st.total ? `${st.learnt} of ${plural(st.total, "topic", "topics")} learnt` : syllabus.title}</small>
            </span>
            <Icon name="next" size={18} />
          </Link>
        )}
        {classes.length > 0 && (
          <Link href={APP_CLASS_ALL}>
            <Icon name="video" size={23} />
            <span>
              <strong>All classes</strong>
              <small>{plural(classes.length, "class", "classes")}, month by month</small>
            </span>
            <Icon name="next" size={18} />
          </Link>
        )}
      </div>
    </div>
  );
}

function Homework({ c, done = [] }: { c: StudentClass; done?: string[] }) {
  const { note } = usePortal();
  if (!c.homework.length) return null;
  return (
    <section className="ap-panel">
      <div>
        <h2>Homework</h2>
        <span className="ap-quiet">For the next class. Tick each one when you’ve done it.</span>
      </div>
      <div className="ap-todo">
        {c.homework.map((h) => (
          <label key={h}>
            <input type="checkbox" checked={done.includes(h)} onChange={(e) => note(c.id, { done: e.target.checked ? [...done, h] : done.filter((x) => x !== h) })} />
            <span aria-hidden="true">
              <Icon name="check" size={17} width={3.2} />
            </span>
            {h}
          </label>
        ))}
      </div>
    </section>
  );
}

export function ClassDay() {
  const id = useSearchParams().get("id");
  const { note } = usePortal();
  return (
    <For role="student">
      {(data) => {
        const c = data.classes.find((x) => x.id === id);
        if (!c) return <Lost what="That class" back={APP_CLASS_ALL} />;
        return (
          <Screen title={c.title} sub={longDay(c.date)} back={APP_CLASS}>
            <div className="ap-class__cols">
              <div className="ap-class__col">
                {c.link && (
                  <a href={c.link} target="_blank" rel="noopener noreferrer" className="ap-watch" onClick={() => note(c.id, { watched: true })}>
                    <span>
                      <Icon name="play" size={24} />
                    </span>
                    <span>
                      <strong>Watch the recording</strong>
                      <small>{data.watched[c.id] ? "You’ve opened this before" : "Opens in a new page"}</small>
                    </span>
                  </a>
                )}
                {!hasRecording(c) && (
                  <Notice title="No recording yet">
                    <span>{TEACHER} hasn’t added it.</span>
                  </Notice>
                )}
                {(c.topics.length > 0 || c.files.length > 0 || c.theory.length > 0) && (
                  <section className="ap-panel">
                    <h2>Taught in this class</h2>
                    {c.topics.map((t, i) => (
                      <div key={i} className="ap-taught">
                        {t.name && <h3>{t.name}</h3>}
                        {t.notes && <p>{t.notes}</p>}
                      </div>
                    ))}
                    <MediaTabs key={c.id} id={c.id} files={c.files} theory={c.theory} onPlay={() => !data.watched[c.id] && note(c.id, { watched: true })} />
                  </section>
                )}
              </div>
              <div className="ap-class__col">
                <Homework c={c} done={data.done[c.id]} />
                {c.personal && (
                  <section className="ap-streak">
                    <h2>Just for you, {data.name.split(" ")[0]}</h2>
                    <p className="ap-class__said">{c.personal}</p>
                    <span>No other student can see this note.</span>
                  </section>
                )}
                {data.syllabus && (
                  <section className="ap-panel">
                    <div>
                      <h2>The whole syllabus</h2>
                      <span className="ap-quiet">{data.syllabus.title}</span>
                    </div>
                    {data.syllabus.topics.length > 0 ? (
                      <>
                        <Topics syllabus={data.syllabus} classes={data.classes} here={c} />
                        {data.syllabus.files.length + data.syllabus.theory.length > 0 && (
                          <Link href={APP_CLASS_SYLLABUS} className="ap-btn ap-btn--soft ap-btn--small">
                            <Icon name="file" size={18} />
                            Files in my syllabus
                          </Link>
                        )}
                      </>
                    ) : (
                      <MediaTabs id="syllabus" files={data.syllabus.files} theory={data.syllabus.theory} />
                    )}
                  </section>
                )}
                <p className="ap-class__private">
                  <Icon name="lock" size={18} />
                  <span>This is for your class only. Please don’t share the recording, as other students may be in it.</span>
                </p>
              </div>
            </div>
          </Screen>
        );
      }}
    </For>
  );
}

export function AllClasses() {
  return <For role="student">{(data) => <ClassList data={data} />}</For>;
}

function ClassList({ data }: { data: Data }) {
  const { classes, watched } = data;
  const [month, setMonth] = useState(classes[0] ? monthOf(classes[0].date) : "");
  const [fresh, setFresh] = useState(false);
  const unseen = (c: StudentClass) => hasRecording(c) && !watched[c.id];
  const list = classes.filter((c) => (!month || monthOf(c.date) === month) && (!fresh || unseen(c)));
  return (
    <Screen title="All classes" sub={plural(classes.length, "class", "classes")} back={APP_CLASS}>
      {classes.length > 0 && (
        <>
          <Months classes={classes} month={month} onMonth={setMonth} />
          <div className="ap-seg" role="group" aria-label="Which classes">
            <button type="button" aria-pressed={!fresh} onClick={() => setFresh(false)}>
              All
            </button>
            <button type="button" aria-pressed={fresh} onClick={() => setFresh(true)}>
              Not watched
            </button>
          </div>
        </>
      )}
      <div className="ap-classrows" aria-live="polite">
        {list.map((c) => (
          <ClassRow key={c.id} href={appClass(c.id)} date={c.date} title={c.title} note={holds(c)} tag={unseen(c) ? "Not watched yet" : undefined} />
        ))}
        {!list.length && (
          <Notice title={!classes.length ? "No classes yet" : fresh ? "You’ve watched them all" : "No classes here"}>
            <span>{!classes.length ? `${TEACHER} will add them here.` : month ? "Choose All months to see the rest." : "New recordings will show here."}</span>
          </Notice>
        )}
      </div>
    </Screen>
  );
}

/** Every topic of the syllabus, theory or practical at a time. `here` is the class whose page this is on. */
function Topics({ syllabus, classes, here }: { syllabus: Syllabus; classes: StudentClass[]; here?: StudentClass }) {
  const [kind, setKind] = useState<Kind | null>(null);
  const has = KINDS.filter((k) => syllabus.topics.some((t) => t.kind === k));
  if (!has.length) return null;
  const shown = kind && has.includes(kind) ? kind : has[0];
  const st = syllabusProgress(syllabus, classes);
  return (
    <>
      <Bar pct={st.pct} label="Topics learnt" />
      <span className="ap-quiet">
        {st.learnt} of {plural(st.total, "topic", "topics")} learnt
      </span>
      <Kinds kind={shown} has={has} onKind={setKind} />
      <div>
        {syllabus.topics
          .filter((t) => t.kind === shown)
          .map((t) => {
            const day = taughtOn(t.name, classes);
            const learnt = t.learnt || Boolean(day);
            const now = here && taughtOn(t.name, [here]);
            const words = (
              <>
                <span className="ap-topic__mark" data-on={learnt || undefined}>
                  {learnt && <Icon name="check" size={18} width={3} />}
                </span>
                <span>
                  <strong>{t.name}</strong>
                  <small>{now ? "Done in this class" : day ? `Learnt ${shortDay(day)}` : learnt ? "Learnt" : "To come"}</small>
                </span>
              </>
            );
            return t.notes ? (
              <details key={t.id} className="ap-topic">
                <summary>
                  {words}
                  <Icon name="down" size={18} />
                </summary>
                <p>{t.notes}</p>
              </details>
            ) : (
              <div key={t.id} className="ap-topic">
                <div>{words}</div>
              </div>
            );
          })}
      </div>
    </>
  );
}

export function MySyllabus() {
  return (
    <For role="student">
      {({ syllabus, classes }) => (
        <Screen title="My syllabus" sub={syllabus ? `Made for you by ${TEACHER}` : undefined} back={APP_CLASS}>
          {syllabus ? (
            <section className="ap-panel">
              <h2>{syllabus.title}</h2>
              <Topics syllabus={syllabus} classes={classes} />
              <MediaTabs id="syllabus" files={syllabus.files} theory={syllabus.theory} />
            </section>
          ) : (
            <Notice title="No syllabus yet">
              <span>{TEACHER} will add it here.</span>
            </Notice>
          )}
        </Screen>
      )}
    </For>
  );
}
