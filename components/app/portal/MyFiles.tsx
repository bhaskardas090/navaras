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
  const [only, setOnly] = useState<Sort>(NO_SORT);
  const [changing, setChanging] = useState<PortalFile | null>(null);
  const leave = useUnsaved(uploading);
  const found = findFiles(files, words, { kind, ...only });

  return (
    <Screen title="My files" sub="Only you see this" back={APP_CLASS} onBack={leave}>
      <div className="ap-class__cols">
        <div className="ap-class__col">
          <section className="ap-panel">
            <div>
              <h2>Upload</h2>
              <span className="ap-quiet">Upload once. While adding a class, search for the file and add it.</span>
            </div>
            <div className="ap-chips ap-chips--gold" role="group" aria-label="What you are uploading">
              {[false, true].map((x) => (
                <button key={String(x)} type="button" aria-pressed={padhant === x} disabled={uploading} onClick={() => setPadhant(x)}>
                  {x ? "Padhant videos" : "Any files"}
                </button>
              ))}
            </div>
            <SortPicker sort={sort} disabled={uploading} onChange={setSort} />
            <FilePicker
              padhant={padhant}
              onAdd={async (f) => {
                await portal.keepFile({ ...f, ...sort, padhant });
                void reload();
              }}
              onBusy={setUploading}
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
              <SortPicker sort={only} filter onChange={setOnly} />
              <Files files={found} onEdit={setChanging} />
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

type Sort = Pick<Sorted, "form" | "level">;
const NO_SORT: Sort = { form: "", level: "" };

/** Which dance form and year files are for; with `filter`, which of them to show. */
function SortPicker({ sort, filter, disabled, onChange }: { sort: Sort; filter?: boolean; disabled?: boolean; onChange: (sort: Sort) => void }) {
  return (
    <div className="ap-sort">
      {(
        [
          ["form", "Dance form", FORMS, "All"],
          ["level", "Year or exam", LEVELS, "All"],
        ] as const
      ).map(([k, label, list, all]) => (
        <label key={k}>
          <span className="ap-label">{label}</span>
          <select value={sort[k]} disabled={disabled} onChange={(e) => onChange({ ...sort, [k]: e.target.value })}>
            <option value="">{filter ? all : "Not chosen"}</option>
            {list.map((x) => (
              <option key={x}>{x}</option>
            ))}
            {filter && <option value={UNSORTED}>Not chosen yet</option>}
          </select>
        </label>
      ))}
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
      <SortPicker sort={sort} disabled={busy} onChange={setSort} />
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
  const [sort, setSort] = useState<Sort>({ form: f.form ?? "", level: f.level ?? "" });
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
        {isVideo(f) && (
          <div className="ap-todo">
            <label>
              <input type="checkbox" checked={padhant} disabled={busy} onChange={(e) => setPadhant(e.target.checked)} />
              <span aria-hidden="true">
                <Icon name="check" size={17} width={3.2} />
              </span>
              Padhant video
            </label>
          </div>
        )}
        {error && (
          <p role="alert" className="ap-error">
            {error}
          </p>
        )}
        <button type="submit" className="ap-btn ap-btn--big" disabled={busy || !clean || (clean === title(f) && padhant === Boolean(f.padhant) && sort.form === (f.form ?? "") && sort.level === (f.level ?? ""))}>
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
