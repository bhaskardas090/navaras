import { HUB_PATH } from "@/lib/content/hub";
import { ABHYAS_PATH } from "@/lib/learner/journal";

/**
 * The installed app's own pages. They live beside the website's (app/app next to app/(site)) and show
 * the same talas, lessons and journal in screens of their own; nothing here changes the website.
 */
export const APP_PATH = "/app";
export const APP_HUB = `${APP_PATH}/hub`;
export const APP_TALA = `${APP_PATH}/tala`;
export const APP_ABHYAS = `${APP_PATH}/abhyas`;
export const APP_LEARNING = `${APP_PATH}/learning`;
export const APP_ABOUT = `${APP_PATH}/about`;
export const APP_PROFILE = `${APP_PATH}/profile`;
export const APP_WELCOME = `${APP_PATH}/welcome`;

/** The student portal, only in the app: the teacher's students, or a student's own classes. */
export const APP_CLASS = `${APP_PATH}/class`;
export const APP_CLASS_ALL = `${APP_CLASS}/all`;
export const APP_CLASS_SYLLABUS = `${APP_CLASS}/syllabus`;
export const appClass = (id: string) => `${APP_CLASS}/day?id=${id}`;
/** `month` (YYYY-MM) is the one whose classes are listed first. */
export const teachStudent = (id: string, month?: string) => `${APP_CLASS}/teach/student?id=${id}${month ? `&month=${month}` : ""}`;
/** `id` opens a class to change; without it, a new one starts. `student` is whose page it goes back to. */
export const teachClass = (at: { id?: string; student?: string } = {}) => `${APP_CLASS}/teach/class${query(at)}`;
export const teachSyllabus = (at: { student?: string } = {}) => `${APP_CLASS}/teach/syllabus${query(at)}`;
/** My files: what the teacher keeps to add to any class. */
export const TEACH_FILES = `${APP_CLASS}/teach/files`;
const query = (at: Record<string, string | undefined>) => {
  const q = new URLSearchParams(Object.entries(at).filter((e): e is [string, string] => Boolean(e[1])));
  return q.size ? `?${q}` : "";
};

export const appSection = (s: { slug: string }) => `${APP_HUB}/${s.slug}`;
export const appItem = (s: { slug: string }, item: { slug: string }) => `${APP_HUB}/${s.slug}/${item.slug}`;

/** Logging in happens on the Welcome screen, which then goes to `next`. */
export const appLogin = (next: string) => `${APP_WELCOME}?next=${encodeURIComponent(next)}`;

/** Website pages with a screen of their own in the app; everything under HUB_PATH is matched below. */
const PAGES: Record<string, string> = {
  "/": APP_PATH,
  "/tala-metronome": APP_TALA,
  [ABHYAS_PATH]: APP_ABHYAS,
  [HUB_PATH]: APP_HUB,
  [`${HUB_PATH}/login`]: APP_WELCOME,
  [`${HUB_PATH}/my-learning`]: APP_LEARNING,
};

/** The app's screen for a page of the website (any ?query and #part kept), or null while it has none. */
export function toApp(href: string): string | null {
  const [, path, rest] = /^([^?#]*)(.*)$/.exec(href)!;
  const clean = path.length > 1 ? path.replace(/\/$/, "") : path;
  if (PAGES[clean]) return PAGES[clean] + rest;
  return clean.startsWith(`${HUB_PATH}/`) ? APP_HUB + clean.slice(HUB_PATH.length) + rest : null;
}
