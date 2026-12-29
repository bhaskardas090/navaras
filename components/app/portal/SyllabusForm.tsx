"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { APP_CLASS, teachStudent } from "@/lib/app/paths";
import { portal } from "@/lib/portal/client";
import { KINDS, KIND_NAMES, LIMITS, taughtOn, withTopics, type Kind, type Portal, type PortalFile, type SyllabusInput, type SyllabusTopic } from "@/lib/portal/types";
import { Icon } from "../icons";
import { Notice } from "../parts";
import { usePortal } from "./Portal";
import { FilePicker, FromMyFiles, TheoryPicker, Who, names, shareLabel, useTheory, useUnsaved, useUploads } from "./formparts";
import { For, Kinds, Screen, shortDay } from "./shared";

const EMPTY: SyllabusInput = { title: "", files: [], theory: [], topics: [] };

/** ?student= opens that student's syllabus; otherwise a new one for whoever is chosen. */
export default function TeachSyllabus() {
  const asked = useSearchParams().get("student");
  return <For role="teacher">{(data) => <Form key={asked ?? "new"} data={data} student={data.students.some((s) => s.id === asked) ? asked! : undefined} />}</For>;
}

function Form({ data, student }: { data: Extract<Portal, { role: "teacher" }>; student?: string }) {
  const { students, syllabi, classes, library } = data;
  const router = useRouter();
  const { reload } = usePortal();
  const mine = student ? syllabi[student] : undefined;
  const [chosen, setChosen] = useState<string[]>(student ? [student] : []);
  const [d, setD] = useState<SyllabusInput>(() => (mine ? { title: mine.title, files: mine.files, theory: mine.theory, topics: mine.topics } : EMPTY));
  const [kind, setKind] = useState<Kind>(KINDS[0]);
  const [adding, setAdding] = useState("");
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const uploads = useUploads();
  const [error, setError] = useState("");
  const back = student ? teachStudent(student) : APP_CLASS;

  const edit = (fn: (p: SyllabusInput) => SyllabusInput) => {
    setDirty(true);
    setD(fn);
  };
  const theory = useTheory(d.theory, (links) => edit((p) => ({ ...p, theory: links })));
  const leave = useUnsaved(dirty || uploading || Boolean(theory.typed.trim()));
  const topic = (id: string, change: Partial<SyllabusTopic>) => edit((p) => ({ ...p, topics: p.topics.map((t) => (t.id === id ? { ...t, ...change } : t)) }));

  const attach = (f: PortalFile) => edit((p) => ({ ...p, files: [...p.files, f] }));
  const addFile = (f: PortalFile) => {
    uploads.added(f);
    attach(f);
  };
  const removeFile = (id: string) => {
    uploads.removed(id);
    edit((p) => ({ ...p, files: p.files.filter((f) => f.id !== id) }));
  };

  /** Adds each line typed as a topic, leaving out names already there. */
  const withNew = (p: SyllabusInput): SyllabusInput => ({ ...p, topics: withTopics(p.topics, kind, adding.split("\n")) });
  const add = () => {
    edit(withNew);
    setAdding("");
  };

  const shown = d.topics.filter((t) => t.kind === kind);
  /** Chosen students whose own syllabus this takes the place of, besides the one being changed. */
  const replaced = students.filter((s) => chosen.includes(s.id) && s.id !== student && syllabi[s.id]);
  const others = students.filter((s) => s.id !== student && syllabi[s.id]);
  const theirs = classes.filter((c) => c.students.some((id) => chosen.includes(id)));

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      // Topics typed but not yet added are saved too.
      const links = await theory.finish();
      await portal.giveSyllabus(chosen, withNew({ ...d, theory: links }));
      uploads.saved();
      setDirty(false);
      await reload();
      router.replace(back);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  if (!students.length)
    return (
      <Screen title="Upload a syllabus" back={APP_CLASS}>
        <Notice title="Add a student first">
          <span>Then you can give them a syllabus.</span>
        </Notice>
      </Screen>
    );

  return (
    <form className="ap-class__form" onSubmit={(e) => void save(e)}>
      <Screen
        title={mine ? "Change the syllabus" : "Upload a syllabus"}
        sub="For the students you choose"
        back={back}
        onBack={leave}
        foot={
          <>
            {error && (
              <p role="alert" className="ap-error">
                {error}
              </p>
            )}
            <button type="submit" className="ap-btn ap-btn--big" disabled={busy || uploading || !chosen.length}>
              {busy ? "Saving…" : uploading ? "Uploading…" : shareLabel(chosen, students)}
            </button>
          </>
        }
      >
        <div className="ap-class__cols">
          <div className="ap-class__col">
            <section className="ap-panel">
              <h2>Who is it for?</h2>
              <Who
                students={students}
                chosen={chosen}
                onChange={(ids) => {
                  setDirty(true);
                  setChosen(ids);
                }}
              />
              {replaced.length > 0 && (
                <p className="ap-class__warn" role="status">
                  This will replace the syllabus of {names(replaced.map((s) => s.name))}.
                </p>
              )}
            </section>
            <section className="ap-panel">
              <h2>The syllabus</h2>
              <label>
                <span className="ap-label">Name</span>
                <input type="text" required maxLength={LIMITS.title} value={d.title} placeholder="For example, First year" onChange={(e) => edit((p) => ({ ...p, title: e.target.value }))} />
              </label>
              <span className="ap-quiet">Upload files, list the topics, or both.</span>
              <FilePicker files={d.files} onAdd={addFile} onRemove={removeFile} onBusy={setUploading}>
                <FromMyFiles library={library} files={d.files} onAdd={attach} onRemove={removeFile} />
              </FilePicker>
              {!mine && others.length > 0 && !d.topics.length && !d.files.length && !d.theory.length && (
                <label>
                  <span className="ap-label">Or start from a copy</span>
                  <select value="" onChange={(e) => syllabi[e.target.value] && edit(() => ({ title: syllabi[e.target.value].title, files: syllabi[e.target.value].files, theory: syllabi[e.target.value].theory, topics: syllabi[e.target.value].topics.map((t) => ({ ...t, learnt: false })) }))}>
                    <option value="">Choose a student</option>
                    {others.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}, {syllabi[s.id].title}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </section>
          </div>
          <div className="ap-class__col">
            <section className="ap-panel">
              <h2>Topics and notes</h2>
              <Kinds
                kind={kind}
                onKind={(k) => {
                  if (adding.trim()) add();
                  setKind(k);
                }}
              />
              {shown.length > 0 && (
                <div>
                  {shown.map((t) => {
                    const day = taughtOn(t.name, theirs);
                    return (
                      <details key={t.id} className="ap-topic">
                        <summary>
                          <span>
                            <strong>{t.name || "No name"}</strong>
                            <small>{[t.notes ? "Notes added" : "No notes yet", day ? `taught ${shortDay(day)}` : t.learnt && "learnt"].filter(Boolean).join(", ")}</small>
                          </span>
                          <Icon name="down" size={18} />
                        </summary>
                        <div className="ap-topicedit">
                          <input type="text" maxLength={LIMITS.title} value={t.name} aria-label="Name of the topic" onChange={(e) => topic(t.id, { name: e.target.value })} />
                          <textarea rows={4} maxLength={LIMITS.notes} value={t.notes} placeholder="Notes for the students" aria-label={`Notes for ${t.name}`} onChange={(e) => topic(t.id, { notes: e.target.value })} />
                          <label className="ap-check">
                            <input type="checkbox" checked={t.learnt} onChange={(e) => topic(t.id, { learnt: e.target.checked })} />
                            Already learnt
                          </label>
                          <button type="button" className="ap-form__delete" onClick={() => edit((p) => ({ ...p, topics: p.topics.filter((x) => x.id !== t.id) }))}>
                            <Icon name="trash" size={18} />
                            Remove this topic
                          </button>
                        </div>
                      </details>
                    );
                  })}
                </div>
              )}
              <label>
                <span className="ap-label">Add {KIND_NAMES[kind].toLowerCase()} topics</span>
                <textarea
                  rows={3}
                  value={adding}
                  placeholder="One on each line"
                  onChange={(e) => {
                    setDirty(true);
                    setAdding(e.target.value);
                  }}
                />
              </label>
              <button type="button" className="ap-btn ap-btn--soft ap-btn--small" disabled={!adding.trim()} onClick={add}>
                <Icon name="plus" size={18} />
                Add to the list
              </button>
            </section>
            <TheoryPicker theory={theory} />
          </div>
        </div>
      </Screen>
    </form>
  );
}
