import { createHash, randomUUID } from "crypto";
import { FieldValue } from "firebase-admin/firestore";
import { isAdminEmail } from "@/lib/admin-email";
import { adminAuth, bucket, firebaseEnabled, firestore } from "@/lib/firebase-admin";
import { HUB_PATH } from "@/lib/content/hub";
import { getPublicHub } from "@/lib/content/store";
import { json } from "@/lib/learner/abhyas-store";
import { SITE_URL } from "@/lib/seo";
import {
  KINDS,
  LIMITS,
  LINK,
  MAX_FILE_GB,
  WRONG_FILE,
  cleanClass,
  cleanEmail,
  cleanFile,
  cleanLink,
  cleanNext,
  cleanSorted,
  cleanSyllabus,
  mediaOf,
  navarasPath,
  withTopics,
  type ClassInput,
  type PageLink,
  type Portal,
  type PortalClass,
  type PortalFile,
  type Student,
  type StudentClass,
  type Syllabus,
} from "./types";

/**
 * The student portal in Firestore:
 *   portal_students/{id}   name, email, next class, and what the student ticked and watched; `id` comes from the email
 *   portal_classes/{id}    a class, with the ids of the students it is for
 *   portal_syllabi/{id}    a student's own syllabus, under the student's id
 *   portal_files/{id}      My files: what the teacher keeps to add to any class, under the file's id
 * and in Storage under portal/{file id}.
 *
 * Only this server reads and writes them, after checking who is asking. The security rules name none
 * of these places, so no browser can reach them.
 */
const students = () => firestore().collection("portal_students");
const classes = () => firestore().collection("portal_classes");
const syllabi = () => firestore().collection("portal_syllabi");
const library = () => firestore().collection("portal_files");
const stored = (id: string) => bucket().file(`portal/${id}`);

const FILE_LINK_HOURS = 6;
/** Firestore takes at most 500 writes at a time. */
const BATCH = 400;

type Teacher = { role: "teacher" };
type AStudent = { role: "student"; id: string };
type Person = Teacher | AStudent | { role: null };

/** Gmail delivers a.b@gmail.com and ab@gmail.com to one person, so they are one student here too. */
function studentId(email: string) {
  const [name, host] = email.toLowerCase().split("@");
  const gmail = host === "gmail.com" || host === "googlemail.com";
  const same = gmail ? `${name.split("+")[0].replaceAll(".", "")}@gmail.com` : `${name}@${host}`;
  return createHash("sha256").update(same).digest("hex").slice(0, 32);
}

/** Who sent this request, from their Firebase ID token, or a response to send back. */
export async function person(req: Request): Promise<Person | Response> {
  if (!firebaseEnabled) return json({ error: "The student portal is not set up here." }, 503);
  const token = req.headers.get("authorization")?.match(/^Bearer (.+)$/)?.[1];
  if (!token) return json({ error: "Please log in." }, 401);
  let who;
  try {
    who = await adminAuth().verifyIdToken(token);
  } catch {
    return json({ error: "Please log in again." }, 401);
  }
  if (isAdminEmail(who.email, who.email_verified)) return { role: "teacher" };
  // An address nobody has proved is theirs opens nothing.
  if (!who.email || !who.email_verified) return { role: null };
  const id = studentId(who.email);
  return (await students().doc(id).get()).exists ? { role: "student", id } : { role: null };
}

/** Runs `work` for the teacher only. A message returned from it is shown on the form. */
export async function asTeacher(req: Request, failed: string, work: () => Promise<unknown>): Promise<Response> {
  try {
    const who = await person(req);
    if (who instanceof Response) return who;
    if (who.role !== "teacher") return json({ error: "Only the teacher can do this." }, 403);
    const out = await work();
    return typeof out === "string" ? json({ error: out }, 400) : json(out ?? { ok: true });
  } catch (e) {
    console.error(e);
    return json({ error: failed }, 500);
  }
}

async function withLinks(files: PortalFile[] = []): Promise<PortalFile[]> {
  return Promise.all(
    files.map(async (f) => {
      if (f.link) return { ...f, url: f.link };
      const [url] = await stored(f.id).getSignedUrl({
        version: "v4",
        action: "read",
        expires: Date.now() + FILE_LINK_HOURS * 3_600_000,
        // An iPhone's .mov holds the same video as an .mp4, but some browsers only play it under that name.
        responseType: f.type === "video/quicktime" ? "video/mp4" : f.type,
        responseDisposition: `inline; filename*=UTF-8''${encodeURIComponent(f.name)}`,
      });
      return { ...f, url };
    }),
  );
}

type Doc = { id: string; data(): unknown };
const newestFirst = (a: PortalClass, b: PortalClass) => (a.date === b.date ? b.created - a.created : a.date < b.date ? 1 : -1);

async function readClasses(docs: Doc[]) {
  const all = docs.map((d) => {
    const data = d.data() as PortalClass & { fileIds?: string[] };
    delete data.fileIds;
    return { ...data, id: d.id };
  });
  return Promise.all(all.sort(newestFirst).map(async (c) => ({ ...c, theory: c.theory ?? [], files: await withLinks(c.files) })));
}

async function readSyllabus(d: Doc): Promise<Syllabus | null> {
  const s = d.data() as (Syllabus & { fileIds?: string[] }) | undefined;
  return s ? { title: s.title, topics: s.topics, theory: s.theory ?? [], updated: s.updated, files: await withLinks(s.files) } : null;
}

async function readLibrary(docs: Doc[]) {
  const all = docs.map((d) => ({ ...(d.data() as PortalFile & { added: number }), id: d.id })).sort((a, b) => b.added - a.added);
  return withLinks(all.map((f) => ({ id: f.id, name: f.name, type: f.type, size: f.size, ...(f.link && { link: f.link }), ...cleanSorted(f, f) })));
}

const readStudent = (d: Doc): Student => {
  const s = d.data() as Student;
  return { id: d.id, name: s.name, email: s.email, added: s.added, done: s.done ?? {}, watched: s.watched ?? {}, next: s.next ?? null };
};

/** Everything the person may see, in one go. */
export async function portalFor(who: Person): Promise<Portal> {
  if (who.role === "teacher") {
    const [people, given, plans, kept] = await Promise.all([students().get(), classes().get(), syllabi().get(), library().get()]);
    return {
      role: "teacher",
      students: people.docs.map(readStudent).sort((a, b) => a.name.localeCompare(b.name)),
      classes: await readClasses(given.docs),
      syllabi: Object.fromEntries(await Promise.all(plans.docs.map(async (d) => [d.id, (await readSyllabus(d))!] as const))),
      library: await readLibrary(kept.docs),
    };
  }
  if (who.role === "student") {
    const [me, given, plan] = await Promise.all([students().doc(who.id).get(), classes().where("students", "array-contains", who.id).get(), syllabi().doc(who.id).get()]);
    if (!me.exists) return { role: null };
    const { name, done, watched, next } = readStudent(me);
    return {
      role: "student",
      name,
      done,
      watched,
      next,
      classes: (await readClasses(given.docs)).map((c): StudentClass => {
        // Named one by one, so that nothing about another student can slip through.
        const { id, date, title, link, topics, files, theory, homework, created, updated } = c;
        return { id, date, title, link, topics, files, theory, homework, created, updated, personal: c.personal?.[who.id] ?? "" };
      }),
      syllabus: await readSyllabus(plan),
    };
  }
  return { role: null };
}

/* ---------- Students ---------- */

const cleanName = (v: unknown) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, LIMITS.name) : "");

export async function addStudent(raw: unknown) {
  const r = (raw ?? {}) as { name?: unknown; email?: unknown };
  const name = cleanName(r.name);
  if (!name) return "Write the student’s name.";
  const email = cleanEmail(r.email);
  if (!email) return "That email doesn’t look right. Use the one they log in to Google with.";
  if (isAdminEmail(email, true)) return "That is your own teacher account.";
  const ref = students().doc(studentId(email));
  const now = await ref.get();
  if (now.exists) return `${(now.data() as Student).name} is already a student with this email.`;
  await ref.create({ name, email, added: Date.now() });
  return { id: ref.id };
}

export async function renameStudent(id: string, raw: unknown) {
  const name = cleanName((raw as { name?: unknown } | null)?.name);
  if (!name) return "Write the student’s name.";
  const ref = students().doc(id);
  if (!(await ref.get()).exists) return "That student wasn’t found.";
  await ref.update({ name });
}

/** Sets a student's next class, or with null takes it away. */
export async function setNext(id: string, raw: unknown) {
  const asked = (raw as { next?: unknown } | null)?.next;
  const next = asked === null ? null : cleanNext(asked);
  if (typeof next === "string") return next;
  const ref = students().doc(id);
  if (!(await ref.get()).exists) return "That student wasn’t found.";
  await ref.update({ next });
}

/** Takes away their access at once, with their syllabus and personal notes. The classes stay for everyone else. */
export async function removeStudent(id: string) {
  const [given, plan] = await Promise.all([classes().where("students", "array-contains", id).get(), syllabi().doc(id).get()]);
  await students().doc(id).delete();
  await syllabi().doc(id).delete();
  for (let i = 0; i < given.docs.length; i += BATCH) {
    const batch = firestore().batch();
    given.docs.slice(i, i + BATCH).forEach((d) => batch.update(d.ref, { students: FieldValue.arrayRemove(id), [`personal.${id}`]: FieldValue.delete() }));
    await batch.commit();
  }
  await dropFiles(fileIds((plan.data() as Syllabus | undefined)?.files));
}

async function known(ids: string[]) {
  const all = new Set((await students().get()).docs.map((d) => d.id));
  return ids.filter((id) => all.has(id));
}

/* ---------- Classes ---------- */

async function checkClass(raw: unknown): Promise<(ClassInput & { fileIds: string[] }) | string> {
  const c = cleanClass(raw);
  if (typeof c === "string") return c;
  const ids = await known(c.students);
  if (!ids.length) return "Choose who the class is for.";
  return { ...c, students: ids, fileIds: fileIds(c.files) };
}

export async function addClass(raw: unknown) {
  const c = await checkClass(raw);
  if (typeof c === "string") return c;
  const now = Date.now();
  return { id: (await classes().add({ ...c, created: now, updated: now })).id };
}

export async function saveClass(id: string, raw: unknown) {
  const ref = classes().doc(id);
  const before = (await ref.get()).data() as PortalClass | undefined;
  if (!before) return "That class wasn’t found. It may have been deleted.";
  const c = await checkClass(raw);
  if (typeof c === "string") return c;
  await ref.set({ ...c, created: before.created, updated: Date.now() });
  await dropFiles(fileIds(before.files).filter((f) => !c.fileIds.includes(f)));
}

export async function removeClass(id: string) {
  const ref = classes().doc(id);
  const before = (await ref.get()).data() as PortalClass | undefined;
  await ref.delete();
  await dropFiles(fileIds(before?.files));
}

/* ---------- Syllabus ---------- */

/** Gives each chosen student their own copy, in place of the one they had. */
export async function giveSyllabus(raw: unknown) {
  const s = cleanSyllabus(raw);
  if (typeof s === "string") return s;
  const asked = (raw as { students?: unknown }).students;
  const ids = await known(Array.isArray(asked) ? [...new Set(asked.filter((x): x is string => typeof x === "string"))] : []);
  if (!ids.length) return "Choose who the syllabus is for.";
  const before = await Promise.all(ids.map((id) => syllabi().doc(id).get()));
  const now = fileIds(s.files);
  for (let i = 0; i < ids.length; i += BATCH) {
    const batch = firestore().batch();
    ids.slice(i, i + BATCH).forEach((id) => batch.set(syllabi().doc(id), { ...s, fileIds: now, updated: Date.now() }));
    await batch.commit();
  }
  await dropFiles(before.flatMap((d) => fileIds((d.data() as Syllabus | undefined)?.files)).filter((f) => !now.includes(f)));
}

/** One tick, or some new topics, on a student's own copy. Read and written together, so quick ticks can't undo each other. */
export async function changeTopics(id: string, raw: unknown): Promise<string | undefined> {
  const r = (raw ?? {}) as { topic?: unknown; learnt?: unknown; kind?: unknown; add?: unknown };
  if (!validId(id)) return "That student wasn’t found.";
  const kind = KINDS.find((k) => k === r.kind);
  const lines = Array.isArray(r.add) ? r.add.filter((x): x is string => typeof x === "string") : null;
  const ref = syllabi().doc(id);
  return firestore().runTransaction(async (t) => {
    const [who, now] = [await t.get(students().doc(id)), await t.get(ref)];
    if (!who.exists) return "That student wasn’t found.";
    const s = now.data() as (Syllabus & { fileIds?: string[] }) | undefined;
    const topics = s?.topics ?? [];
    if (lines && kind) {
      const next = withTopics(topics, kind, lines);
      if (next.length === topics.length) return topics.length >= LIMITS.topics ? `A syllabus can have up to ${LIMITS.topics} topics.` : "Those topics are already there.";
      t.set(ref, { ...(s ?? { title: "Syllabus", files: [], theory: [], fileIds: [] }), topics: next, updated: Date.now() });
      return;
    }
    if (typeof r.learnt !== "boolean" || !topics.some((x) => x.id === r.topic)) return "That topic wasn’t found. It may have been removed.";
    t.update(ref, { topics: topics.map((x) => (x.id === r.topic ? { ...x, learnt: r.learnt } : x)), updated: Date.now() });
  });
}

/* ---------- Theory ---------- */

/** The website's own pages, named for people; the Hub's are looked up. */
const PAGES: Record<string, string> = {
  "/": "Navaras home",
  "/tala-metronome": "Tala Metronome",
  "/abhyas": "Abhyas, the practice journal",
  "/navaras-dance-company": "Navaras Dance Company",
  "/navaras-weddings": "Navaras Weddings",
  "/navaras-dresses": "Navaras Dresses",
  "/contact": "Contact us",
  "/privacy": "Privacy policy",
  "/terms": "Terms",
  "/app/about": "About us",
  [`${HUB_PATH}/my-learning`]: "My learning",
};
const NO_PAGE = "That page isn’t on Navaras. Check the link, and that the page is published.";

/** The Navaras page a pasted link leads to, with its title. */
export async function findTheory(raw: unknown, here: string): Promise<PageLink | string> {
  const path = navarasPath((raw as { link?: unknown } | null)?.link, here);
  if (!path) return "Only links to pages on Navaras can be added, and not the admin, login or My class. Open the page, copy its link and paste it here.";
  const [page, query] = path.split("?");
  if (Object.hasOwn(PAGES, page)) {
    const tala = new URLSearchParams(query).get("tala")?.slice(0, 60);
    return { path, title: tala ? `${PAGES[page]}: ${tala}` : PAGES[page], note: "Navaras" };
  }
  if (page !== HUB_PATH && !page.startsWith(`${HUB_PATH}/`)) return findOther(path);
  const [section, item, more] = path.slice(HUB_PATH.length + 1).split("/").map(decodeURIComponent);
  if (!section) return { path, title: "Natyashastra Hub", note: "All sections" };
  const s = more === undefined && (await getPublicHub()).sections.find((x) => x.slug === section);
  if (!s) return NO_PAGE;
  if (!item) return { path, title: s.title, note: "Whole section" };
  const chapter = s.chapters.find((c) => c.slug === item);
  if (chapter) return { path, title: chapter.title, note: s.title };
  const quiz = s.quizzes.find((q) => q.slug === item);
  return quiz ? { path, title: quiz.title, note: `Quiz, ${s.title}` } : NO_PAGE;
}

/** Any other page, or a photo or file, on the live website: asks the website whether it is there and what it is called. */
async function findOther(path: string): Promise<PageLink | string> {
  const res = await fetch(SITE_URL + path, { cache: "no-store", signal: AbortSignal.timeout(8000) }).catch(() => null);
  if (!res) return "Navaras didn’t answer. Please try again.";
  const html = res.ok && res.headers.get("content-type")?.startsWith("text/html");
  const title = html ? /<title>([^<]+)<\/title>/i.exec(await res.text())?.[1].replace(/ — Navaras$/, "").replaceAll("&amp;", "&") : undefined;
  if (!html) await res.body?.cancel();
  return res.ok ? { path, title: title || decodeURIComponent(path.slice(path.lastIndexOf("/") + 1)), note: "Navaras" } : NO_PAGE;
}

/* ---------- My files ---------- */

const NO_FILE = "That file wasn’t found. It may have been removed.";
const fileId = (id: string) => /^[0-9a-f-]{36}$/.test(id);

/** Keeps a file that has just been uploaded, or a link. */
export async function keepFile(raw: unknown) {
  const r = (raw ?? {}) as Record<string, unknown>;
  const isLink = r.type === LINK;
  if (isLink && !cleanLink(r.link)) return "That link doesn’t look right. Copy it again and paste the whole link.";
  const f = cleanFile(isLink ? { ...r, id: randomUUID() } : r);
  if (!f) return isLink ? "Give the link a name." : WRONG_FILE;
  if (!isLink && (!fileId(f.id) || !(await stored(f.id).exists())[0])) return "That file didn’t finish uploading. Please try again.";
  const { id, ...rest } = f;
  await library().doc(id).set({ ...rest, ...cleanSorted(r, f), added: Date.now() });
  return { id };
}

/** A new name, and how it is sorted. */
export async function changeFile(id: string, raw: unknown) {
  const r = (raw ?? {}) as { name?: unknown };
  const name = typeof r.name === "string" ? r.name.trim().slice(0, 160) : "";
  if (!name) return "Write a name.";
  const f = fileId(id) && ((await library().doc(id).get()).data() as PortalFile | undefined);
  if (!f) return NO_FILE;
  await library().doc(id).update({ name, ...cleanSorted(raw, f) });
}

/** Takes it out of My files. The file itself is deleted only when no class or syllabus has it. */
export async function forgetFile(id: string) {
  if (!fileId(id)) return NO_FILE;
  await library().doc(id).delete();
  await dropFiles([id]);
}

/* ---------- What a student does ---------- */

/** Notes a tick or an opened recording, only for a class this student was given. */
export async function noteActivity(who: AStudent, raw: unknown) {
  const r = (raw ?? {}) as { id?: unknown; done?: unknown; watched?: unknown };
  if (typeof r.id !== "string" || !validId(r.id)) return "That class wasn’t found.";
  const c = (await classes().doc(r.id).get()).data() as PortalClass | undefined;
  if (!c?.students.includes(who.id)) return "That class wasn’t found.";
  const change: Record<string, unknown> = {};
  if (Array.isArray(r.done)) {
    const done = r.done;
    change[`done.${r.id}`] = c.homework.filter((h) => done.includes(h));
  }
  if (r.watched === true) change[`watched.${r.id}`] = Date.now();
  if (Object.keys(change).length) await students().doc(who.id).update(change);
}

/* ---------- Files ---------- */

const fileIds = (files: PortalFile[] = []) => files.map((f) => f.id);

/** Where the browser sends a file, piece by piece. Only this one file can be written there, and only from `origin`. */
export async function startUpload(raw: unknown, origin: string): Promise<{ file: PortalFile; to: string } | string> {
  const r = (raw ?? {}) as { name?: unknown; type?: unknown; size?: unknown };
  const type = typeof r.type === "string" ? r.type : "";
  if (!mediaOf({ type })) return WRONG_FILE;
  const size = Number(r.size);
  if (!Number.isInteger(size) || size < 1) return "That file is empty.";
  if (size > MAX_FILE_GB * 1024 ** 3) return `That file is over ${MAX_FILE_GB} GB. Make it smaller and try again.`;
  await sweep();
  const id = randomUUID();
  const [to] = await stored(id).createResumableUpload({ origin, metadata: { contentType: type, contentLength: size } });
  return { file: { id, name: (typeof r.name === "string" && r.name.trim().slice(0, 160)) || "File", type, size }, to };
}

export async function discardFile(id: string) {
  if (fileId(id)) await dropFiles([id]);
}

const LEFT_MS = 3 * 24 * 3_600_000;
/** Clears uploads from days ago that were never kept or used, as when the app was closed before saving. */
async function sweep() {
  try {
    const [files] = await bucket().getFiles({ prefix: "portal/" });
    await dropFiles(files.filter((f) => Date.parse(String(f.metadata.timeCreated)) < Date.now() - LEFT_MS).map((f) => f.name.slice("portal/".length)));
  } catch (e) {
    console.error(e);
  }
}

/** Deletes files nothing uses any more. One in My files stays, and so does one that another class or syllabus has. */
async function dropFiles(ids: string[]) {
  await Promise.all(
    [...new Set(ids)].map(async (id) => {
      try {
        const [kept, ...uses] = await Promise.all([library().doc(id).get(), ...[classes(), syllabi()].map((c) => c.where("fileIds", "array-contains", id).limit(1).get())] as const);
        if (!kept.exists && uses.every((u) => u.empty)) await stored(id).delete({ ignoreNotFound: true });
      } catch (e) {
        // The change itself is saved; a file left behind can't be opened by anyone.
        console.error(e);
      }
    }),
  );
}

export const validId = (id: string) => /^[A-Za-z0-9]{1,40}$/.test(id);
