"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { APP_CLASS, teachStudent } from "@/lib/app/paths";
import { shift, today } from "@/lib/learner/journal";
import { portal } from "@/lib/portal/client";
import { KINDS, LIMITS, cleanLink, sameName, taughtOn, type ClassInput, type Kind, type Portal, type PortalClass, type PortalFile } from "@/lib/portal/types";
import { Icon } from "../icons";
import { Notice, longDay } from "../parts";
import { usePortal } from "./Portal";
import { FilePicker, FromMyFiles, TheoryPicker, Who, shareLabel, useTheory, useUnsaved, useUploads } from "./formparts";
import { For, Kinds, Lost, Screen, monthOf, shortDay } from "./shared";

/** ?id= changes a class; otherwise a new one, for ?student=. Either way it goes back to that student. */
export default function TeachClass() {
  const params = useSearchParams();
  const id = params.get("id");
  const student = params.get("student");
  return (
    <For role="teacher">
      {(data) => {
        const c = id ? data.classes.find((x) => x.id === id) : undefined;
        if (id && !c) return <Lost what="That class" back={APP_CLASS} />;
        return <Form key={id ?? "new"} data={data} was={c} student={data.students.some((s) => s.id === student) ? student! : undefined} />;
      }}
    </For>
  );
}

/** The chosen students' syllabus, to tick what was done in this class. A tick adds the topic to the class, which marks it learnt. */
function FromSyllabus({ data, was, chosen, topics, onChange }: { data: Extract<Portal, { role: "teacher" }>; was?: PortalClass; chosen: string[]; topics: ClassInput["topics"]; onChange: (topics: ClassInput["topics"]) => void }) {
  const [kind, setKind] = useState<Kind | null>(null);
  // Students can have different syllabi: a topic several of them have is shown once.
  const all = chosen.flatMap((id) => data.syllabi[id]?.topics ?? []).filter((t, i, list) => list.findIndex((x) => x.kind === t.kind && sameName(x.name, t.name)) === i);
  const has = KINDS.filter((k) => all.some((t) => t.kind === k));
  if (!has.length) return <span className="ap-quiet">They have no syllabus topics yet. You can add them on a student’s page.</span>;
  const shown = kind && has.includes(kind) ? kind : has[0];
  const others = data.classes.filter((c) => c.id !== was?.id && c.students.some((id) => chosen.includes(id)));

  const tick = (name: string, on: boolean) => {
    if (on) return onChange([...topics.filter((t) => t.name.trim() || t.notes.trim()), { name, notes: "" }]);
    const mine = topics.filter((t) => sameName(t.name, name));
    if (mine.some((t) => t.notes.trim()) && !window.confirm(`Take “${name}” off this class? The notes you wrote for it here will go too.`)) return;
    const left = topics.filter((t) => !mine.includes(t));
    onChange(left.length ? left : [{ name: "", notes: "" }]);
  };

  return (
    <>
      <Kinds kind={shown} has={has} onKind={setKind} />
      <div className="ap-todo">
        {all
          .filter((t) => t.kind === shown)
          .map((t) => {
            const day = taughtOn(t.name, others);
            return (
              <label key={t.id}>
                <input type="checkbox" checked={topics.some((x) => sameName(x.name, t.name))} onChange={(e) => tick(t.name, e.target.checked)} />
                <span aria-hidden="true">
                  <Icon name="check" size={17} width={3.2} />
                </span>
                <span>
                  {t.name}
                  {(day || t.learnt) && <small>{day ? `Also taught ${shortDay(day)}` : "Already marked done"}</small>}
                </span>
              </label>
            );
          })}
      </div>
    </>
  );
}

function Form({ data, was, student }: { data: Extract<Portal, { role: "teacher" }>; was?: PortalClass; student?: string }) {
  const { students, syllabi, library } = data;
  const router = useRouter();
  const { reload } = usePortal();
  const [d, setD] = useState<ClassInput>(() =>
    was
      ? { date: was.date, title: was.title, link: was.link, students: was.students, topics: was.topics.length ? was.topics : [{ name: "", notes: "" }], files: was.files, theory: was.theory, homework: was.homework, personal: was.personal }
      : { date: today(), title: "", link: "", students: student ? [student] : [], topics: [{ name: "", notes: "" }], files: [], theory: [], homework: [], personal: {} },
  );
  /** Kept as typed, one on each line; split when it is saved. */
  const [homework, setHomework] = useState(d.homework.join("\n"));
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const uploads = useUploads();
  const [error, setError] = useState("");
  const ask = useRef<HTMLDialogElement>(null);
  const now = today();
  const back = student ? teachStudent(student) : APP_CLASS;

  const edit = (fn: (p: ClassInput) => ClassInput) => {
    setDirty(true);
    setD(fn);
  };
  const set = <K extends keyof ClassInput>(k: K, v: ClassInput[K]) => edit((p) => ({ ...p, [k]: v }));
  const theory = useTheory(d.theory, (links) => set("theory", links));
  const leave = useUnsaved(dirty || uploading || Boolean(theory.typed.trim()));
  const topic = (i: number, change: Partial<ClassInput["topics"][number]>) => edit((p) => ({ ...p, topics: p.topics.map((t, j) => (j === i ? { ...t, ...change } : t)) }));

  const attach = (f: PortalFile) => edit((p) => ({ ...p, files: [...p.files, f] }));
  const addFile = (f: PortalFile) => {
    uploads.added(f);
    attach(f);
  };
  const removeFile = (id: string) => {
    uploads.removed(id);
    edit((p) => ({ ...p, files: p.files.filter((f) => f.id !== id) }));
  };

  /** Topic names from the chosen students' syllabus, offered while typing. */
  const known = [...new Set(d.students.flatMap((id) => syllabi[id]?.topics.map((t) => t.name) ?? []))];
  const noted = d.students.filter((id) => id in d.personal);
  const rest = students.filter((s) => d.students.includes(s.id) && !(s.id in d.personal));
  const badLink = cleanLink(d.link) === null;

  const run = async (work: () => Promise<unknown>, then = back) => {
    setError("");
    setBusy(true);
    try {
      await work();
      uploads.saved();
      setDirty(false);
      await reload();
      router.replace(then);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };
  const save = (e: FormEvent) => {
    e.preventDefault();
    void run(async () => {
      const links = await theory.finish();
      await portal.saveClass(was?.id, { ...d, theory: links, homework: homework.split("\n") });
      // Opens on the month of this class, which can be an earlier one.
    }, student && teachStudent(student, monthOf(d.date)));
  };

  if (!students.length)
    return (
      <Screen title="Add a class" back={APP_CLASS}>
        <Notice title="Add a student first">
          <span>Then you can share a class with them.</span>
        </Notice>
      </Screen>
    );

  return (
    <form className="ap-class__form" onSubmit={save}>
      <Screen
        title={was ? "Change this class" : "Add a class"}
        sub={d.date && longDay(d.date)}
        back={back}
        onBack={leave}
        foot={
          <>
            {error && (
              <p role="alert" className="ap-error">
                {error}
              </p>
            )}
            <button type="submit" className="ap-btn ap-btn--big" disabled={busy || uploading || !d.students.length}>
              {busy ? "Saving…" : uploading ? "Uploading…" : was && d.students.length ? "Save changes" : shareLabel(d.students, students)}
            </button>
          </>
        }
      >
        <div className="ap-class__cols">
          <div className="ap-class__col">
            <section className="ap-panel">
              <div>
                <h2>
                  <label htmlFor="ap-date">Date of the class</label>
                </h2>
                <span className="ap-quiet">{was ? "Change it if the class was on another day." : "For a class from another day, choose its date here."}</span>
              </div>
              {!was && (
                <div className="ap-chips ap-chips--gold" role="group" aria-label="Day">
                  {[
                    ["Today", now],
                    ["Yesterday", shift(now, -1)],
                  ].map(([name, date]) => (
                    <button key={name} type="button" aria-pressed={d.date === date} onClick={() => set("date", date)}>
                      {name}
                    </button>
                  ))}
                </div>
              )}
              <input id="ap-date" type="date" required value={d.date} onChange={(e) => set("date", e.target.value)} />
            </section>

            <section className="ap-panel">
              <h2>Who is it for?</h2>
              <Who students={students} chosen={d.students} onChange={(ids) => set("students", ids)} />
            </section>

            <section className="ap-panel">
              <h2>The class</h2>
              <label>
                <span className="ap-label">Name of the class</span>
                <input type="text" required maxLength={LIMITS.title} value={d.title} placeholder="What it was about" onChange={(e) => set("title", e.target.value)} />
              </label>
            </section>

            <section className="ap-panel">
              <div>
                <h2>Recording and files</h2>
                <span className="ap-quiet">Paste a link, add files, or both. You can add them later.</span>
              </div>
              <label>
                <span className="ap-label">Recording link</span>
                <input type="text" inputMode="url" autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={LIMITS.link} value={d.link} placeholder="Paste the link here" aria-invalid={badLink || undefined} aria-describedby="ap-link-note" onChange={(e) => set("link", e.target.value)} />
              </label>
              <span id="ap-link-note" className={badLink ? "ap-error" : "ap-quiet"}>
                {badLink ? "That doesn’t look like a link. Copy it again and paste the whole of it." : "Check that the link opens for people other than you."}
              </span>
              <div>
                <span className="ap-label">Files</span>
                <span className="ap-quiet">A video of the class, photos, music or notes. Students open and play them in the app.</span>
              </div>
              <FilePicker files={d.files} onAdd={addFile} onRemove={removeFile} onBusy={setUploading}>
                <FromMyFiles library={library} files={d.files} onAdd={attach} onRemove={removeFile} />
              </FilePicker>
            </section>

            <section className="ap-panel">
              <h2>
                <label htmlFor="ap-homework">Homework for the next class</label>
              </h2>
              <textarea
                id="ap-homework"
                rows={4}
                value={homework}
                placeholder="One on each line"
                onChange={(e) => {
                  setDirty(true);
                  setHomework(e.target.value);
                }}
              />
            </section>
          </div>

          <div className="ap-class__col">
            <section className="ap-panel">
              <div>
                <h2>What you taught</h2>
                <span className="ap-quiet">Tick what you did from their syllabus, or write a topic below.</span>
              </div>
              <FromSyllabus data={data} was={was} chosen={d.students} topics={d.topics} onChange={(topics) => set("topics", topics)} />
              <datalist id="ap-topics">
                {known.map((n) => (
                  <option key={n} value={n} />
                ))}
              </datalist>
              {d.topics.map((t, i) => (
                <div key={i} className="ap-topicedit">
                  <div>
                    <input type="text" list="ap-topics" maxLength={LIMITS.title} value={t.name} placeholder="Topic" aria-label={`Topic ${i + 1}`} onChange={(e) => topic(i, { name: e.target.value })} />
                    {d.topics.length > 1 && (
                      <button type="button" className="ap-round ap-round--clear" aria-label={`Remove topic ${i + 1}`} onClick={() => set("topics", d.topics.filter((_, j) => j !== i))}>
                        <Icon name="close" size={18} width={2.4} />
                      </button>
                    )}
                  </div>
                  <textarea rows={3} maxLength={LIMITS.notes} value={t.notes} placeholder="Notes for the students" aria-label={`Notes for topic ${i + 1}`} onChange={(e) => topic(i, { notes: e.target.value })} />
                </div>
              ))}
              <button type="button" className="ap-btn ap-btn--soft ap-btn--small" onClick={() => set("topics", [...d.topics, { name: "", notes: "" }])}>
                <Icon name="plus" size={18} />
                Add a topic
              </button>
            </section>

            <TheoryPicker theory={theory} />

            <section className="ap-panel">
              <div>
                <h2>Only for one student</h2>
                <span className="ap-quiet">If you want to. Nobody else sees it.</span>
              </div>
              {noted.map((id) => (
                <label key={id}>
                  <span className="ap-label">{students.find((s) => s.id === id)?.name}</span>
                  <textarea rows={3} maxLength={LIMITS.notes} value={d.personal[id]} onChange={(e) => set("personal", { ...d.personal, [id]: e.target.value })} />
                </label>
              ))}
              {rest.length > 0 && (
                <label>
                  <span className="ap-label">Write a note to</span>
                  <select value="" onChange={(e) => e.target.value && set("personal", { ...d.personal, [e.target.value]: "" })}>
                    <option value="">Choose a student</option>
                    {rest.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </section>

            {was && (
              <button type="button" className="ap-form__delete" disabled={busy} onClick={() => ask.current?.showModal()}>
                <Icon name="trash" size={18} />
                Delete this class
              </button>
            )}
          </div>
        </div>
      </Screen>
      {was && (
        <dialog ref={ask} className="ap-ask" aria-labelledby="ap-ask">
          <h2 id="ap-ask">Delete this class?</h2>
          <p>
            {was.title}, {longDay(was.date)}. Its notes, homework and every file you uploaded here, videos too, will be deleted for every student. Anything in My files stays there.{was.link && " The video at the recording link stays where it is."} This can’t be undone.
          </p>
          <button
            type="button"
            className="ap-btn ap-btn--big ap-btn--soft"
            onClick={() => {
              ask.current?.close();
              void run(() => portal.removeClass(was.id));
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
