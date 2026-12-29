"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { portal } from "@/lib/portal/client";
import { ACCEPT, LIMITS, MAX_FILE_GB, mediaOf, typeOf, type PageLink, type PortalFile, type Student } from "@/lib/portal/types";
import { Icon } from "../icons";
import { Bar } from "../parts";
import { Files, Theory, about, findFiles } from "./shared";

/** Small pieces of the teacher's forms. */

/** Asks before typed work is lost, when the page is closed or Back is tapped. */
export function useUnsaved(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    const stop = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener("beforeunload", stop);
    return () => removeEventListener("beforeunload", stop);
  }, [dirty]);
  return (e: React.MouseEvent) => {
    if (dirty && !confirm("Leave without saving? What you’ve changed here will be lost.")) e.preventDefault();
  };
}

export function Who({ students, chosen, onChange }: { students: Student[]; chosen: string[]; onChange: (ids: string[]) => void }) {
  const all = chosen.length === students.length;
  return (
    <>
      <div className="ap-chips ap-chips--gold" role="group" aria-label="Students">
        {students.map((s) => (
          <button key={s.id} type="button" aria-pressed={chosen.includes(s.id)} onClick={() => onChange(chosen.includes(s.id) ? chosen.filter((x) => x !== s.id) : [...chosen, s.id])}>
            {s.name}
          </button>
        ))}
      </div>
      {students.length > 1 && (
        <button type="button" className="ap-btn ap-btn--soft ap-btn--small" onClick={() => onChange(all ? [] : students.map((s) => s.id))}>
          {all ? "Clear all" : "Choose everyone"}
        </button>
      )}
    </>
  );
}

/**
 * Files uploaded on this form. Any that aren't in what is saved are deleted: at once when they are
 * removed, the rest when the form is left.
 */
export function useUploads() {
  const fresh = useRef(new Set<string>());
  useEffect(() => {
    const left = fresh.current;
    return () => {
      left.forEach(portal.discard);
      left.clear();
    };
  }, []);
  return {
    added: useCallback((f: PortalFile) => void fresh.current.add(f.id), []),
    removed: useCallback((id: string) => {
      if (fresh.current.delete(id)) portal.discard(id);
    }, []),
    saved: useCallback(() => fresh.current.clear(), []),
  };
}

/** Whether this browser can play a video or audio file. Students' phones are much the same, so it is a fair warning. */
const plays = (file: File, kind: "video" | "audio") =>
  new Promise<boolean>((resolve) => {
    const m = document.createElement(kind);
    const url = URL.createObjectURL(file);
    const end = (ok: boolean) => {
      clearTimeout(slow);
      URL.revokeObjectURL(url);
      resolve(ok);
    };
    const slow = setTimeout(() => end(true), 8000);
    m.preload = "metadata";
    // Sound with no picture means the picture is in a form this browser can't show.
    m.onloadedmetadata = () => end(!(m instanceof HTMLVideoElement) || m.videoWidth > 0);
    m.onerror = () => end(false);
    m.src = url;
  });

/** How many files are listed before anything is typed, and after. */
const NEWEST = 4;
const FOUND = 8;

/** Finds files in My files and adds them here, without uploading them again. */
export function FromMyFiles({ library, files, onAdd, onRemove }: { library: PortalFile[]; files: PortalFile[]; onAdd: (f: PortalFile) => void; onRemove: (id: string) => void }) {
  const [words, setWords] = useState("");
  if (!library.length) return <span className="ap-quiet">To use a file again and again, upload it once in My files, on the My students page. Then you can search for it here.</span>;
  const typed = words.trim() !== "";
  const found = findFiles(library, words);
  const shown = found.slice(0, typed ? FOUND : NEWEST);
  const full = files.length >= LIMITS.files;
  return (
    <div className="ap-find">
      <label>
        <span className="ap-label">Add from My files</span>
        <input
          type="text"
          inputMode="search"
          enterKeyHint="search"
          autoComplete="off"
          value={words}
          placeholder="Name, dance form or year"
          onChange={(e) => setWords(e.target.value)}
          // The form itself isn't finished yet.
          onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
        />
      </label>
      {shown.length > 0 && (
        <div className="ap-todo">
          {shown.map((f) => {
            const on = files.some((x) => x.id === f.id);
            return (
              <label key={f.id}>
                <input type="checkbox" checked={on} disabled={full && !on} onChange={() => (on ? onRemove(f.id) : onAdd(f))} />
                <span aria-hidden="true">
                  <Icon name="check" size={17} width={3.2} />
                </span>
                <span>
                  {f.name}
                  <small>{about(f)}</small>
                </span>
              </label>
            );
          })}
        </div>
      )}
      <span className="ap-quiet" role="status">
        {full ? `You can add up to ${LIMITS.files} files.` : typed && !found.length ? "Nothing in My files has that name." : found.length > shown.length ? (typed ? `${found.length - shown.length} more. Type more of the name.` : "These are your newest. Search to find the rest.") : ""}
      </span>
    </div>
  );
}

/** Adds photos, video, audio and documents, one after another. With `files`, shows what is added so far, and `children` before the button. */
export function FilePicker({ files, children, padhant, onAdd, onRemove, onBusy }: { files?: PortalFile[]; children?: ReactNode; /** Only videos, of Padhant. */ padhant?: boolean; onAdd: (f: PortalFile) => void | Promise<void>; onRemove?: (id: string) => void; onBusy: (busy: boolean) => void }) {
  const [now, setNow] = useState<{ name: string; pct: number; at: number; of: number } | null>(null);
  const [error, setError] = useState("");
  const [warn, setWarn] = useState<string[]>([]);
  const stop = useRef<AbortController | null>(null);

  // Leaving the form ends the upload.
  useEffect(() => () => stop.current?.abort(), []);

  const pick = async (input: HTMLInputElement) => {
    const picked = [...(input.files ?? [])];
    // Cleared now, so that the same file can be chosen again after a problem.
    input.value = "";
    if (!picked.length) return;
    setError("");
    setWarn([]);
    if (files && files.length + picked.length > LIMITS.files) return setError(`You can add up to ${LIMITS.files} files.`);
    const mine = (stop.current = new AbortController());
    onBusy(true);
    try {
      for (const [i, file] of picked.entries()) {
        const show = (pct: number) => setNow({ name: file.name, pct, at: i + 1, of: picked.length });
        show(0);
        const kind = mediaOf({ type: typeOf(file) ?? "" });
        if ((kind === "video" || kind === "audio") && !(await plays(file, kind))) setWarn((w) => [...w, file.name]);
        if (mine.signal.aborted) break;
        const done = await portal.upload(file, show, mine.signal);
        if (mine.signal.aborted) portal.discard(done.id);
        else await onAdd(done);
      }
    } catch (e) {
      if (!mine.signal.aborted) setError((e as Error).message);
    }
    setNow(null);
    onBusy(false);
  };

  return (
    <>
      {files && <Files files={files} onRemove={onRemove} />}
      {children}
      {now ? (
        <div className="ap-sending">
          <div>
            <strong>{now.name}</strong>
            <button type="button" className="ap-btn ap-btn--soft ap-btn--small" onClick={() => stop.current?.abort()}>
              Stop
            </button>
          </div>
          <Bar pct={now.pct} label="Uploaded" />
          <span className="ap-quiet">
            {now.of > 1 && `File ${now.at} of ${now.of}. `}
            {now.pct}% uploaded. Keep this page open.{files && " You can fill in the rest now."}
          </span>
        </div>
      ) : (
        <>
          <label className="ap-btn ap-btn--soft ap-btn--small ap-upload">
            <Icon name="up" size={19} />
            {padhant ? "Upload Padhant videos" : "Upload files"}
            <input type="file" multiple accept={padhant ? "video/*" : ACCEPT} onChange={(e) => void pick(e.currentTarget)} />
          </label>
          <span className="ap-quiet">
            {padhant ? "Videos" : "Photos, video, audio, PDF or Word"}, up to {MAX_FILE_GB} GB each.{files && " A file uploaded here doesn’t go into My files."}
          </span>
        </>
      )}
      {warn.length > 0 && (
        <p role="status" className="ap-class__warn">
          {names(warn.map((n) => `“${n}”`))} may not play on every phone. MP4 for video and MP3 for audio work best.
        </p>
      )}
      {error && (
        <p role="alert" className="ap-error">
          {error}
        </p>
      )}
    </>
  );
}

/**
 * Links to pages on Navaras. `finish` gives the whole list for saving, with a link that was typed but not yet
 * added; it throws when that link can't be used, and the box says why.
 */
export function useTheory(links: PageLink[], onChange: (links: PageLink[]) => void) {
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const finish = async () => {
    if (!typed.trim()) return links;
    setError("");
    setBusy(true);
    try {
      if (links.length >= LIMITS.theory) throw new Error(`You can add up to ${LIMITS.theory} links.`);
      const found = await portal.theory(typed.trim());
      const next = links.some((l) => l.path === found.path) ? links : [...links, found];
      onChange(next);
      setTyped("");
      return next;
    } catch (e) {
      setError((e as Error).message);
      throw new Error("Check the theory link.");
    } finally {
      setBusy(false);
    }
  };
  const type = (text: string) => {
    setTyped(text);
    setError("");
  };
  return { links, onChange, typed, type, busy, error, finish };
}

export function TheoryPicker({ theory }: { theory: ReturnType<typeof useTheory> }) {
  const { links, onChange, typed, type, busy, error, finish } = theory;
  const add = () => void finish().catch(() => {});
  return (
    <section className="ap-panel">
      <div>
        <h2>Theory from Navaras</h2>
        <span className="ap-quiet">Any page on Navaras: a Hub chapter, a tala or anything else. Students find it under Theory.</span>
      </div>
      <Theory links={links} onRemove={(path) => onChange(links.filter((l) => l.path !== path))} />
      <label>
        <span className="ap-label">Navaras link</span>
        <input
          type="text"
          inputMode="url"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          maxLength={LIMITS.link}
          value={typed}
          placeholder="Paste a Navaras link"
          aria-invalid={Boolean(error) || undefined}
          onChange={(e) => type(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            // Adds the link; the form itself isn't finished yet.
            e.preventDefault();
            if (!busy) add();
          }}
        />
      </label>
      {error && (
        <p role="alert" className="ap-error">
          {error}
        </p>
      )}
      <button type="button" className="ap-btn ap-btn--soft ap-btn--small" disabled={busy || !typed.trim()} onClick={add}>
        <Icon name="plus" size={18} />
        {busy ? "Checking…" : "Add the link"}
      </button>
    </section>
  );
}

/** "Meera", "Meera and Diya", "Meera, Diya and 3 more". */
export function names(list: string[]) {
  if (list.length <= 2) return list.join(" and ");
  return list.length === 3 ? `${list[0]}, ${list[1]} and ${list[2]}` : `${list[0]}, ${list[1]} and ${list.length - 2} more`;
}

export function shareLabel(chosen: string[], students: Student[]) {
  const one = chosen.length === 1 && students.find((s) => s.id === chosen[0]);
  return !chosen.length ? "Choose a student first" : one ? `Share with ${one.name}` : `Share with ${chosen.length} students`;
}
