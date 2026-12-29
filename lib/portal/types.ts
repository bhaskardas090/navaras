/**
 * The student portal ("My class" in the installed app). The teacher adds students by email and gives
 * them classes and a syllabus; a student sees only what was given to them.
 * Shared by the screens (components/app/portal) and the API (app/api/portal).
 */

import { HUB_PATH } from "@/lib/content/hub";

/** What students call their teacher. */
export const TEACHER = "Tisha Ma’am";

/** `url` is a private link that works for a few hours. It is made afresh each time the portal loads, never saved. */
export type PortalFile = { id: string; name: string; type: string; size: number; url?: string; /** Where it leads, when it is a link kept in My files and not a file. */ link?: string } & Partial<Sorted>;
/** How the teacher sorts My files. Kept only there: a class or syllabus gets the file without it. */
export type Sorted = {
  /** A video of a tala being recited. */
  padhant: boolean;
  /** Any of FORMS and of LEVELS, in their order: one file can be for several. */
  forms: string[];
  levels: string[];
};
export const FORMS = ["Kathak", "Bharatanatyam", "Odissi", "Kuchipudi", "Manipuri", "Mohiniyattam", "Kathakali", "Sattriya", "Other dance form"];
/** The examination or year a file is for. */
export const LEVELS = ["Adya", "Madhya", "Purna", "1st year", "2nd year", "3rd year", "4th year", "5th year"];
/** The `type` of a link. */
export const LINK = "link";

/** A page of Navaras: its address on the website, its title, and what it is part of. */
export type PageLink = { path: string; title: string; note: string };

export type ClassInput = {
  /** YYYY-MM-DD */
  date: string;
  title: string;
  /** Where the recording is, or "" until there is one. */
  link: string;
  students: string[];
  topics: { name: string; notes: string }[];
  files: PortalFile[];
  theory: PageLink[];
  homework: string[];
  /** Student id → a note only that student sees. */
  personal: Record<string, string>;
};
export type PortalClass = ClassInput & { id: string; created: number; updated: number };

/** A class as one student gets it: nothing about anyone else. */
export type StudentClass = Omit<PortalClass, "students" | "personal"> & { personal: string };

export const KINDS = ["theory", "practical"] as const;
export type Kind = (typeof KINDS)[number];
export const KIND_NAMES: Record<Kind, string> = { practical: "Practical", theory: "Theory" };

/** `learnt`: marked by the teacher. A topic taught in a class counts as learnt without it. */
export type SyllabusTopic = { id: string; kind: Kind; name: string; notes: string; learnt: boolean };
export type SyllabusInput = { title: string; files: PortalFile[]; theory: PageLink[]; topics: SyllabusTopic[] };
export type Syllabus = SyllabusInput & { updated: number };

/** `done`: class id → the homework ticked, by its words. `watched`: class id → when they opened the recording. */
export type Activity = { done: Record<string, string[]>; watched: Record<string, number> };
/** `at`: when it starts, as a moment in time, so that a student in another country sees their own hour. */
export type NextClass = { at: number; link: string };
export type Student = Activity & { id: string; name: string; email: string; added: number; next: NextClass | null };

export type Portal =
  | { role: null }
  | { role: "teacher"; students: Student[]; classes: PortalClass[]; syllabi: Record<string, Syllabus>; /** My files, newest first. */ library: PortalFile[] }
  | ({ role: "student"; name: string; next: NextClass | null; classes: StudentClass[]; syllabus: Syllabus | null } & Activity);

export const LIMITS = { name: 80, title: 120, link: 2000, notes: 6000, line: 300, topics: 200, homework: 30, files: 30, theory: 30 };
/** Files go from the browser straight to Storage, so a whole class on video fits. */
export const MAX_FILE_GB = 2;

export const MEDIA = ["photo", "video", "audio", "document"] as const;
export type Media = (typeof MEDIA)[number];

/** What can be uploaded: the endings of each kind of file, with the type a browser knows it by. */
const ENDINGS: Record<Media, Record<string, string>> = {
  photo: { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", gif: "image/gif" },
  video: { mp4: "video/mp4", m4v: "video/mp4", mov: "video/quicktime", webm: "video/webm" },
  audio: { mp3: "audio/mpeg", m4a: "audio/mp4", aac: "audio/aac", wav: "audio/wav", ogg: "audio/ogg", opus: "audio/ogg", flac: "audio/flac" },
  document: { pdf: "application/pdf", doc: "application/msword", docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" },
};
/** For the file chooser. Phones offer the camera roll for photos and videos when they are named this way. */
export const ACCEPT = ["image/*", "video/*", "audio/*", ...Object.keys(ENDINGS.document).map((e) => `.${e}`)].join(",");

const TYPES = new Map(MEDIA.flatMap((m) => Object.values(ENDINGS[m]).map((type) => [type, m] as const)));
export const mediaOf = (f: Pick<PortalFile, "type">): Media | undefined => TYPES.get(f.type);
export const isVideo = (f: Pick<PortalFile, "type">) => mediaOf(f) === "video";

/** A file's type: the browser's own word for it when we know it, else from its ending, as names for audio differ. Null when it can't be used. */
export function typeOf(file: { name: string; type: string }): string | null {
  if (TYPES.has(file.type)) return file.type;
  const end = /\.([a-z0-9]+)$/i.exec(file.name)?.[1].toLowerCase() ?? "";
  for (const m of MEDIA) if (Object.hasOwn(ENDINGS[m], end)) return ENDINGS[m][end];
  return null;
}
export const WRONG_FILE = "That kind of file can’t be added. Choose a photo (JPG, PNG), a video (MP4, MOV), audio (MP3, M4A, WAV), a PDF or a Word file.";

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const list = (v: unknown, max: number): Record<string, unknown>[] => (Array.isArray(v) ? v.slice(0, max).filter((x) => x && typeof x === "object") : []);
const uuid = (v: unknown) => (typeof v === "string" && /^[A-Za-z0-9-]{8,40}$/.test(v) ? v : "");

/** Only web addresses, so a link can never run anything. Null when it isn't one. */
export function cleanLink(v: unknown): string | null {
  const s = str(v, LIMITS.link);
  if (!s) return "";
  try {
    const u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(s) ? s : `https://${s}`);
    return (u.protocol === "https:" || u.protocol === "http:") && u.hostname.includes(".") ? u.href : null;
  } catch {
    return null;
  }
}

/**
 * The Google Meet address in what was pasted, which can be the whole invitation; null when there is none.
 * Only the meeting itself is kept: what follows it can name the teacher's own Google account.
 */
export function meetLink(v: unknown): string | null {
  const found = /(?:^|[^\w.-])(meet\.google\.com\/(?:lookup\/)?|g\.co\/meet\/)([\w-]+)/i.exec(str(v, LIMITS.link));
  return found && !/^(new|landing|lookup)$/i.test(found[2]) ? `https://${found[1].toLowerCase()}${found[2]}` : null;
}

/** A next class stays up this long after it starts, for anyone joining late. */
const STAYS_MS = 3 * 3_600_000;
export const isComing = (n: NextClass | null): n is NextClass => n !== null && Date.now() < n.at + STAYS_MS;

export function cleanNext(raw: unknown): NextClass | string {
  const r = (raw ?? {}) as { at?: unknown; link?: unknown };
  if (typeof r.at !== "number" || !Number.isSafeInteger(r.at)) return "Choose the day and time of the class.";
  const link = meetLink(r.link);
  if (!link) return "That isn’t a Google Meet link. Copy it from Google Meet and paste it here.";
  const next = { at: r.at, link };
  if (!isComing(next)) return "That time has passed. Choose a later one.";
  if (next.at > Date.now() + 366 * 24 * 3_600_000) return "That is more than a year away. Check the day.";
  return next;
}

const NAVARAS = ["navaras.in", "www.navaras.in"];
/** The app's own screens, with the website page each one shows. */
const APP_SCREENS: Record<string, string> = { "/app": "/", "/app/tala": "/tala-metronome", "/app/abhyas": "/abhyas", "/app/learning": `${HUB_PATH}/my-learning` };
/** Not for students to be sent to: the admin, logging in, and pages that are each person's own. */
const CLOSED = /^\/(admin|api|_next|coming-soon|app(?!\/about$)|natyashastra-hub\/login)(\/|$)/i;
/**
 * The website address of the Navaras page a link leads to, from a link to it on the website or in the
 * app; null for anything else. `here` is the address this copy of Navaras runs at, for trying things out.
 */
export function navarasPath(v: unknown, here = ""): string | null {
  const s = str(v, LIMITS.link);
  try {
    const u = new URL(s.startsWith("/") ? `https://${NAVARAS[0]}${s}` : /^https?:\/\//i.test(s) ? s : `https://${s}`);
    if (!s || (!NAVARAS.includes(u.hostname) && u.host !== here)) return null;
    // Throws on a broken %, so that what is kept can always be read back.
    decodeURIComponent(u.pathname);
    // One slash at the start: a browser reads two as the address of another website.
    const at = u.pathname.replace(/\/{2,}/g, "/").replace(/(.)\/$/, "$1");
    const path = APP_SCREENS[at] ?? at.replace(/^\/app\/hub(?=\/|$)/, HUB_PATH);
    if (CLOSED.test(path)) return null;
    // A link to the metronome can name the tala to open.
    return path === "/tala-metronome" ? path + u.search : path;
  } catch {
    return null;
  }
}

const cleanTheory = (v: unknown): PageLink[] =>
  list(v, LIMITS.theory)
    .map((t) => ({ path: navarasPath(t.path) ?? "", title: str(t.title, 300), note: str(t.note, 300) }))
    .filter((t, i, all) => t.path && t.title && all.findIndex((x) => x.path === t.path) === i);

/** A file or link as it is saved, or null when it isn't one. */
export function cleanFile(f: Record<string, unknown>): PortalFile | null {
  const file = { id: uuid(f.id), name: str(f.name, 160), type: str(f.type, 100), size: Math.max(0, Math.round(Number(f.size)) || 0) };
  if (!file.id || !file.name) return null;
  if (file.type !== LINK) return mediaOf(file) ? file : null;
  const link = cleanLink(f.link);
  return link ? { ...file, size: 0, link } : null;
}
export function cleanSorted(raw: unknown, f: Pick<PortalFile, "type">): Sorted {
  const r = (raw ?? {}) as Record<string, unknown>;
  // At first a file had one of each, saved as `form` and `level`.
  const forms: unknown[] = Array.isArray(r.forms) ? r.forms : [r.form];
  const levels: unknown[] = Array.isArray(r.levels) ? r.levels : [r.level];
  return { padhant: r.padhant === true && isVideo(f), forms: FORMS.filter((x) => forms.includes(x)), levels: LEVELS.filter((x) => levels.includes(x)) };
}
const cleanFiles = (v: unknown) =>
  list(v, LIMITS.files)
    .map(cleanFile)
    .filter((f) => f !== null);

/** Cleans what the form sent, or returns a message saying what's wrong. */
export function cleanClass(raw: unknown): ClassInput | string {
  if (!raw || typeof raw !== "object") return "Nothing to save.";
  const r = raw as Record<string, unknown>;
  const students = [...new Set((Array.isArray(r.students) ? r.students : []).map(uuid).filter(Boolean))];
  if (!students.length) return "Choose who the class is for.";
  const date = typeof r.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(r.date) && !Number.isNaN(Date.parse(r.date)) ? r.date : "";
  if (!date) return "Choose the day of the class.";
  const title = str(r.title, LIMITS.title);
  if (!title) return "Give the class a name.";
  const link = cleanLink(r.link);
  if (link === null) return "That recording link doesn’t look right. Copy it again and paste the whole link.";
  const personal = r.personal && typeof r.personal === "object" ? (r.personal as Record<string, unknown>) : {};
  return {
    date,
    title,
    link,
    students,
    topics: list(r.topics, LIMITS.topics)
      .map((t) => ({ name: str(t.name, LIMITS.title), notes: str(t.notes, LIMITS.notes) }))
      .filter((t) => t.name || t.notes),
    files: cleanFiles(r.files),
    theory: cleanTheory(r.theory),
    homework: [...new Set((Array.isArray(r.homework) ? r.homework : []).map((h) => str(h, LIMITS.line)).filter(Boolean))].slice(0, LIMITS.homework),
    personal: Object.fromEntries(students.map((id) => [id, str(personal[id], LIMITS.notes)]).filter(([, note]) => note)),
  };
}

export function cleanSyllabus(raw: unknown): SyllabusInput | string {
  if (!raw || typeof raw !== "object") return "Nothing to save.";
  const r = raw as Record<string, unknown>;
  const title = str(r.title, LIMITS.title);
  if (!title) return "Give the syllabus a name.";
  const topics = list(r.topics, LIMITS.topics)
    .map((t) => ({
      id: uuid(t.id),
      kind: KINDS.find((k) => k === t.kind) ?? "practical",
      name: str(t.name, LIMITS.title),
      notes: str(t.notes, LIMITS.notes),
      learnt: t.learnt === true,
    }))
    .filter((t) => t.id && t.name);
  const files = cleanFiles(r.files);
  const theory = cleanTheory(r.theory);
  if (!topics.length && !files.length && !theory.length) return "Add a file, a theory link or at least one topic.";
  return { title, files, theory, topics };
}

/** An address people log in with, tidied; null when it isn't one. */
export function cleanEmail(v: unknown): string | null {
  const s = str(v, 320).toLowerCase();
  return /^[^\s@/]+@[^\s@/]+\.[^\s@/]+$/.test(s) ? s : null;
}

/** Whether there is something to watch: a link, or a video the teacher uploaded. */
export const hasRecording = (c: Pick<ClassInput, "link" | "files">) => Boolean(c.link) || c.files.some(isVideo);

export const sameName = (a: string, b: string) => a.trim().toLowerCase().replace(/\s+/g, " ") === b.trim().toLowerCase().replace(/\s+/g, " ");

/** The topics with new ones added by name, leaving out empty lines and names already there. */
export function withTopics(topics: SyllabusTopic[], kind: Kind, lines: string[]): SyllabusTopic[] {
  const all = [...topics];
  for (const line of lines) {
    const name = line.trim().slice(0, LIMITS.title);
    if (name && all.length < LIMITS.topics && !all.some((t) => t.kind === kind && sameName(t.name, name))) all.push({ id: crypto.randomUUID(), kind, name, notes: "", learnt: false });
  }
  return all;
}

/** The day a topic was first taught, among the classes given. */
export const taughtOn = (name: string, classes: Pick<PortalClass, "date" | "topics">[]) =>
  classes
    .filter((c) => c.topics.some((t) => sameName(t.name, name)))
    .map((c) => c.date)
    .sort()[0];

export function syllabusProgress(s: SyllabusInput, classes: Pick<PortalClass, "date" | "topics">[]) {
  const learnt = s.topics.filter((t) => t.learnt || taughtOn(t.name, classes)).length;
  return { learnt, total: s.topics.length, pct: s.topics.length ? Math.round((learnt / s.topics.length) * 100) : 0 };
}
