import { compressImage } from "@/lib/compress-image";
import { auth } from "@/lib/firebase";
import { LINK, MAX_FILE_GB, WRONG_FILE, typeOf, type ClassInput, type PageLink, type Kind, type NextClass, type Portal, type PortalFile, type Sorted, type SyllabusInput } from "./types";

/** Calls the portal's API as the person logged in. */
async function call<T>(path: string, method = "GET", body?: string): Promise<T> {
  const user = auth.currentUser;
  if (!user) throw new Error("Please log in.");
  let res: Response;
  try {
    res = await fetch(`/api/portal${path}`, { method, body, headers: { "Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}` } });
  } catch {
    throw new Error("Check your connection and try again.");
  }
  const out = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(out.error ?? "Something went wrong. Please try again.");
  return out;
}
const send = (path: string, method: string, body?: unknown) => call<{ id?: string }>(path, method, body === undefined ? undefined : JSON.stringify(body));

/** Storage takes pieces in multiples of 256 KB. */
const PIECE = 16 * 1024 * 1024;
const TRIES = 6;

/** The storage said no, so trying again won't help. */
class Refused extends Error {}

/** Sends the bytes from `from`, or with none only asks how much has arrived. Gives back how much that is. */
const put = (to: string, file: Blob, from: number | null, stop: AbortSignal, onSent?: (bytes: number) => void) =>
  new Promise<number>((resolve, reject) => {
    if (stop.aborted) return reject(new DOMException("Stopped", "AbortError"));
    const end = from === null ? 0 : Math.min(file.size, from + PIECE);
    const x = new XMLHttpRequest();
    const abort = () => x.abort();
    x.open("PUT", to);
    x.setRequestHeader("Content-Range", from === null ? `bytes */${file.size}` : `bytes ${from}-${end - 1}/${file.size}`);
    if (from !== null) x.upload.onprogress = (e) => onSent?.(from + e.loaded);
    x.onload = () => {
      if (x.status === 200 || x.status === 201) return resolve(file.size);
      if (x.status !== 308) return reject(x.status >= 400 && x.status < 500 && x.status !== 408 && x.status !== 429 ? new Refused() : new Error(String(x.status)));
      const got = /-(\d+)$/.exec(x.getResponseHeader("Range") ?? "")?.[1];
      resolve(got ? Number(got) + 1 : 0);
    };
    x.onerror = () => reject(new Error("offline"));
    x.onabort = () => reject(new DOMException("Stopped", "AbortError"));
    x.onloadend = () => stop.removeEventListener("abort", abort);
    stop.addEventListener("abort", abort);
    x.send(from === null ? null : file.slice(from, end));
  });

export const portal = {
  load: () => call<Portal>(""),
  addStudent: (name: string, email: string) => send("/students", "POST", { name, email }),
  renameStudent: (id: string, name: string) => send(`/students/${id}`, "PUT", { name }),
  setNext: (id: string, next: NextClass | null) => send(`/students/${id}`, "PATCH", { next }),
  removeStudent: (id: string) => send(`/students/${id}`, "DELETE"),
  saveClass: (id: string | undefined, c: ClassInput) => (id ? send(`/classes/${id}`, "PUT", c) : send("/classes", "POST", c)),
  removeClass: (id: string) => send(`/classes/${id}`, "DELETE"),
  markTopic: (student: string, topic: string, learnt: boolean) => send(`/syllabus/${student}`, "PATCH", { topic, learnt }),
  addTopics: (student: string, kind: Kind, add: string[]) => send(`/syllabus/${student}`, "PATCH", { kind, add }),
  giveSyllabus: (students: string[], s: SyllabusInput) => send("/syllabus", "PUT", { ...s, students }),
  note: (id: string, what: { done?: string[]; watched?: true }) => send("/mine", "POST", { id, ...what }),
  /** My files. */
  keepFile: (f: PortalFile) => send("/library", "POST", f),
  keepLink: (link: string, name: string, sorted: Partial<Sorted>) => send("/library", "POST", { ...sorted, type: LINK, link, name }),
  changeFile: (id: string, name: string, sorted: Sorted) => send(`/library/${id}`, "PUT", { ...sorted, name }),
  forgetFile: (id: string) => send(`/library/${id}`, "DELETE"),
  /** Sends a file in pieces, photos made smaller first. A lost connection is tried again from the last piece that arrived. */
  async upload(picked: File, onProgress: (pct: number) => void, stop: AbortSignal): Promise<PortalFile> {
    const f = picked.type.startsWith("image/") ? await compressImage(picked) : picked;
    const type = typeOf(f);
    if (!type) throw new Error(WRONG_FILE);
    if (f.size > MAX_FILE_GB * 1024 ** 3) throw new Error(`“${f.name}” is over ${MAX_FILE_GB} GB. Make it smaller and try again.`);
    const { file, to } = await call<{ file: PortalFile; to: string }>("/files", "POST", JSON.stringify({ name: f.name, type, size: f.size }));
    let at = 0;
    for (let failed = 0, lost = false; at < f.size; ) {
      try {
        const before: number = at;
        at = await put(to, f, lost ? null : at, stop, (sent) => onProgress(Math.min(99, Math.floor((sent / f.size) * 100))));
        lost = false;
        if (at > before) failed = 0;
      } catch (e) {
        if (stop.aborted) throw e;
        if (e instanceof Refused || ++failed >= TRIES) throw new Error(`“${f.name}” stopped uploading. Check your connection and try again.`);
        lost = true;
        await new Promise((r) => setTimeout(r, 1000 * 2 ** failed));
      }
    }
    return file;
  },
  /** The Navaras page a link leads to; throws, saying why, when it isn't one. */
  theory: (link: string) => call<PageLink>("/theory", "POST", JSON.stringify({ link })),
  /** For an upload that wasn't kept. Nothing waits for it, and one that is in use stays. */
  discard: (id: string) => void send(`/files/${id}`, "DELETE").catch(console.error),
};
