"use client";

import { useRef, useState, type FormEvent } from "react";
import { APP_CLASS } from "@/lib/app/paths";
import { portal } from "@/lib/portal/client";
import { FORMS, LEVELS, LIMITS, cleanLink, isVideo, type PortalFile, type Sorted } from "@/lib/portal/types";
import { Icon } from "../icons";
import { Notice, plural } from "../parts";
import { usePortal } from "./Portal";
import { FilePicker, useUnsaved } from "./formparts";
import { FILE_KINDS, Files, For, Screen, UNSORTED, findFiles, title, type FileKind } from "./shared";

/** Everything the teacher keeps: uploaded once, then found and added to any class. */
export default function MyFiles() {
  return <For role="teacher">{(data) => <Library files={data.library} />}</For>;
}

function Library({ files }: { files: PortalFile[] }) {
  const { reload } = usePortal();
  const [uploading, setUploading] = useState(false);
  const [padhant, setPadhant] = useState(false);
  const [sort, setSort] = useState<Sort>(NO_SORT);
  const [words, setWords] = useState("");
  const [kind, setKind] = useState<FileKind | "">("");
  const [form, setForm] = useState("");
  const [level, setLevel] = useState("");
  const [changing, setChanging] = useState<PortalFile | null>(null);
  const leave = useUnsaved(uploading);
  const found = findFiles(files, words, { kind, form, level });

  return (
    <Screen title="My files" sub="Only you see this" back={APP_CLASS} onBack={leave}>
      <div className="ap-class__cols ap-mine">
        <div className="ap-class__col ap-mine__add">
          <section className="ap-panel">
            <div>
              <h2>Upload</h2>
              <span className="ap-quiet">Upload once. While adding a class, search for the file and add it.</span>
            </div>
            <SortPicker sort={sort} disabled={uploading} onChange={setSort} />
            <PadhantTick on={padhant} disabled={uploading} onChange={setPadhant} />
            <FilePicker
              onAdd={async (f) => {
                await portal.keepFile({ ...f, ...sort, padhant });
                void reload();
              }}
              onBusy={(on) => {
                setUploading(on);
                // Ticked afresh each time, so that the next video isn't taken for Padhant by mistake.
                if (!on) setPadhant(false);
              }}
            />
          </section>
          <AddLink />
        </div>
        <section className="ap-class__col ap-class__list ap-panel">
          <h2>{files.length ? plural(files.length, "file or link", "files and links") : "Your files"}</h2>
          {files.length ? (
            <>
              <input type="text" inputMode="search" enterKeyHint="search" autoComplete="off" value={words} placeholder="Name, dance form or year" aria-label="Search My files" onChange={(e) => setWords(e.target.value)} />
              <div className="ap-chips" role="group" aria-label="Kind of file">
                {(["", ...FILE_KINDS.map(([k]) => k)] as const).map((k) => (
                  <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)}>
                    {FILE_KINDS.find(([x]) => x === k)?.[1] ?? "All"}
                  </button>
                ))}
              </div>
              <div className="ap-sort">
                <Only label="Dance form" list={FORMS} value={form} onChange={setForm} />
                <Only label="Year or exam" list={LEVELS} value={level} onChange={setLevel} />
              </div>
              {/* Another search starts from the top of the list. */}
              <div key={[words, kind, form, level].join("|")} className="ap-mine__files">
                <Files files={found} onEdit={setChanging} />
              </div>
              {!found.length && <span className="ap-quiet">Nothing found. Try another word, or choose All.</span>}
            </>
          ) : (
            <Notice title="Nothing here yet">
              <span>Upload your notes, photos, videos and music, or add a link.</span>
            </Notice>
          )}
        </section>
      </div>
      {changing && <Change key={changing.id} f={changing} onClose={() => setChanging(null)} />}
    </Screen>
  );
}

type Sort = Pick<Sorted, "forms" | "levels">;
const NO_SORT: Sort = { forms: [], levels: [] };

/** Which dance forms and years files are for. */
function SortPicker({ sort, disabled, onChange }: { sort: Sort; disabled?: boolean; onChange: (sort: Sort) => void }) {
  return (
    <>
      <Several label="Dance form, one or more" list={FORMS} chosen={sort.forms} disabled={disabled} onChange={(forms) => onChange({ ...sort, forms })} />
      <Several label="Year or exam, one or more" list={LEVELS} chosen={sort.levels} disabled={disabled} onChange={(levels) => onChange({ ...sort, levels })} />
    </>
  );
}

function Several({ label, list, chosen, disabled, onChange }: { label: string; list: string[]; chosen: string[]; disabled?: boolean; onChange: (chosen: string[]) => void }) {
  return (
    <div>
      <span className="ap-label">{label}</span>
      <div className="ap-chips ap-chips--gold" role="group" aria-label={label}>
        {list.map((x) => {
          const on = chosen.includes(x);
          return (
            <button key={x} type="button" aria-pressed={on} disabled={disabled} onClick={() => onChange(list.filter((l) => (l === x ? !on : chosen.includes(l))))}>
              {x}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Shows only the files for one dance form or year. */
function Only({ label, list, value, onChange }: { label: string; list: string[]; value: string; onChange: (value: string) => void }) {
  return (
    <label>
      <span className="ap-label">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">All</option>
        {list.map((x) => (
          <option key={x}>{x}</option>
        ))}
        <option value={UNSORTED}>Not chosen yet</option>
      </select>
    </label>
  );
}

function PadhantTick({ on, disabled, onChange }: { on: boolean; disabled?: boolean; onChange: (on: boolean) => void }) {
  return (
    <div className="ap-todo">
      <label>
        <input type="checkbox" checked={on} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
        <span aria-hidden="true">
          <Icon name="check" size={17} width={3.2} />
        </span>
        Padhant video
      </label>
    </div>
  );
}

function AddLink() {
  const { reload } = usePortal();
  const [link, setLink] = useState("");
  const [name, setName] = useState("");
  const [sort, setSort] = useState<Sort>(NO_SORT);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const wrong = cleanLink(link) === null;

  const add = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await portal.keepLink(link, name, sort);
      await reload();
      setLink("");
      setName("");
    } catch (err) {
      setError((err as Error).message);
    }
    setBusy(false);
  };

  return (
    <form className="ap-panel" onSubmit={(e) => void add(e)}>
      <h2>Add a link</h2>
      <label>
        <span className="ap-label">Link</span>
        <input type="text" inputMode="url" required autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={LIMITS.link} value={link} placeholder="Paste the link here" aria-invalid={wrong || undefined} onChange={(e) => setLink(e.target.value)} />
      </label>
      {wrong && <span className="ap-error">That doesn’t look like a link. Copy it again and paste the whole of it.</span>}
      <label>
        <span className="ap-label">Name</span>
        <input type="text" required autoComplete="off" maxLength={LIMITS.title} value={name} placeholder="What you’ll search for" onChange={(e) => setName(e.target.value)} />
      </label>
      {link.trim() && <SortPicker sort={sort} disabled={busy} onChange={setSort} />}
      {error && (
        <p role="alert" className="ap-error">
          {error}
        </p>
      )}
      <button type="submit" className="ap-btn ap-btn--soft ap-btn--small" disabled={busy || wrong || !link.trim() || !name.trim()}>
        <Icon name="plus" size={18} />
        {busy ? "Adding…" : "Add the link"}
      </button>
    </form>
  );
}

/** A new name for a file, how it is sorted, or taking it out of My files. */
function Change({ f, onClose }: { f: PortalFile; onClose: () => void }) {
  const { reload } = usePortal();
  const [name, setName] = useState(title(f));
  const [padhant, setPadhant] = useState(Boolean(f.padhant));
  const [sort, setSort] = useState<Sort>({ forms: f.forms ?? [], levels: f.levels ?? [] });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const box = useRef<HTMLDialogElement>(null);
  const clean = name.trim();

  const run = async (work: () => Promise<unknown>) => {
    setBusy(true);
    setError("");
    try {
      await work();
      await reload();
      box.current?.close();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <dialog
      ref={(d) => {
        box.current = d;
        if (d && !d.open) d.showModal();
      }}
      className="ap-ask"
      aria-labelledby="ap-file"
      onCancel={(e) => busy && e.preventDefault()}
      onClose={onClose}
    >
      <h2 id="ap-file">Change this {f.link ? "link" : "file"}</h2>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          // The ending stays, as phones use it to know what a file is.
          void run(() => portal.changeFile(f.id, clean + f.name.slice(title(f).length), { ...sort, padhant }));
        }}
      >
        <label>
          <span className="ap-label">Name</span>
          <input type="text" autoComplete="off" required maxLength={LIMITS.title} value={name} disabled={busy} onChange={(e) => setName(e.target.value)} />
        </label>
        <SortPicker sort={sort} disabled={busy} onChange={setSort} />
        {isVideo(f) && <PadhantTick on={padhant} disabled={busy} onChange={setPadhant} />}
        {error && (
          <p role="alert" className="ap-error">
            {error}
          </p>
        )}
        <button type="submit" className="ap-btn ap-btn--big" disabled={busy || !clean || (clean === title(f) && padhant === Boolean(f.padhant) && sort.forms.join() === (f.forms ?? []).join() && sort.levels.join() === (f.levels ?? []).join())}>
          Save
        </button>
        <button type="button" className="ap-btn ap-btn--big ap-btn--soft" disabled={busy} onClick={() => box.current?.close()}>
          Cancel
        </button>
        <button type="button" className="ap-form__delete" disabled={busy} onClick={() => confirm(`Remove “${title(f)}” from My files? This can’t be undone. Classes and syllabi that already have it will keep it.`) && void run(() => portal.forgetFile(f.id))}>
          <Icon name="trash" size={18} />
          Remove from My files
        </button>
      </form>
    </dialog>
  );
}
