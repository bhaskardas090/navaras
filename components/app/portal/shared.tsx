"use client";

import Link from "next/link";
import { useRef, useState, type ReactNode } from "react";
import { AudioPlayer, VideoPlayer } from "@/components/MediaPlayer";
import { useLearner } from "@/components/hub/LearnerProvider";
import { APP_CLASS, APP_HUB, APP_PATH, APP_PROFILE, APP_TALA, appLogin, toApp } from "@/lib/app/paths";
import { shift, today } from "@/lib/learner/journal";
import { FORMS, KINDS, KIND_NAMES, LEVELS, mediaOf, navarasPath, type PageLink, type Kind, type Media, type Portal, type PortalFile } from "@/lib/portal/types";
import { Icon } from "../icons";
import { Notice, dateOf, longDay } from "../parts";
import { usePortal } from "./Portal";

/** The way to Profile on a phone, for people whose tab bar has My class in its place. */
export function Me() {
  const { learner } = useLearner();
  const { member } = usePortal();
  if (!member || !learner) return null;
  return (
    <Link href={APP_PROFILE} className="ap-me" aria-label="Your profile">
      {learner.name.trim()[0]?.toUpperCase() ?? <Icon name="user" size={22} />}
    </Link>
  );
}

/** A screen with a back button, for everything inside My class. */
export function Screen({ title, sub, back, onBack, children, foot }: { title: string; sub?: ReactNode; back: string; onBack?: (e: React.MouseEvent) => void; children: ReactNode; foot?: ReactNode }) {
  return (
    <>
      <div className="ap-page ap-class">
        <header className="ap-class__head">
          <Link href={back} className="ap-round" aria-label="Back" onClick={onBack}>
            <Icon name="back" size={22} width={2.4} />
          </Link>
          <div>
            <h1>{title}</h1>
            {sub && <span className="ap-quiet">{sub}</span>}
          </div>
        </header>
        {children}
      </div>
      {foot && <div className="ap-foot ap-class__foot">{foot}</div>}
    </>
  );
}

type Role = "teacher" | "student";
type Data<R extends Role> = Extract<Portal, { role: R }>;

/** Shows a screen only to the person it is for, once their data is here; otherwise says why it isn't shown. */
export function For<R extends Role>({ role, children }: { role: R; children: (data: Data<R>) => ReactNode }) {
  const { ready, learner } = useLearner();
  const { data, error, reload } = usePortal();
  if (ready && !learner)
    return (
      <Alone title="Log in to see your class">
        <span>Use the Google account your teacher added.</span>
        <Link href={appLogin(APP_CLASS)} className="ap-btn">
          Log in
        </Link>
      </Alone>
    );
  if (data?.role === role) return children(data as Data<R>);
  if (data && !data.role)
    return (
      <Alone title="This is for Navaras students">
        <span>
          You’re logged in as {learner?.email}. If you learn with Navaras, ask your teacher to add this email, then come back.
        </span>
        <button type="button" className="ap-btn" onClick={() => void reload()}>
          Check again
        </button>
      </Alone>
    );
  if (data)
    return (
      <Alone title="This screen isn’t for you">
        <Link href={APP_CLASS} className="ap-btn">
          Go to My class
        </Link>
      </Alone>
    );
  if (error)
    return (
      <Alone title={error}>
        <button type="button" className="ap-btn" onClick={() => void reload()}>
          Try again
        </button>
      </Alone>
    );
  return (
    <div className="ap-page" aria-busy="true" aria-label="Loading">
      <span className="ap-skel" style={{ height: 40, width: "60%" }} />
      <span className="ap-skel" style={{ height: 180 }} />
      <span className="ap-skel" style={{ height: 90 }} />
      <span className="ap-skel" style={{ height: 90 }} />
    </div>
  );
}

function Alone({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="ap-page ap-class">
      <h1 className="ap-title">My class</h1>
      <Notice title={title}>{children}</Notice>
      <Link href={APP_PATH} className="ap-class__home">
        Back to Home
      </Link>
    </div>
  );
}

/** Something the link names is gone, or was never this person's. */
export function Lost({ what, back }: { what: string; back: string }) {
  return (
    <Screen title="My class" back={back}>
      <Notice title={`${what} isn’t here`}>
        <span>It may have been deleted.</span>
        <Link href={back} className="ap-btn ap-btn--soft">
          Go back
        </Link>
      </Notice>
    </Screen>
  );
}

const size = (bytes: number) => (bytes >= 1024 ** 3 ? `${(bytes / 1024 ** 3).toFixed(1)} GB` : bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);
const kindOf = (type: string) => ({ photo: "Photo", video: "Video", audio: "Audio", document: type === "application/pdf" ? "PDF" : "Word file" })[mediaOf({ type }) ?? "document"];
/** A file's name without its ending, for people. */
export const title = (f: PortalFile) => (f.link ? f.name : f.name.replace(/\.[a-z0-9]{2,4}$/i, ""));
export const about = (f: PortalFile) =>
  [f.forms?.length === FORMS.length ? "All dance forms" : f.forms?.join(", "), f.levels?.length === LEVELS.length ? "All years" : f.levels?.join(", "), f.link ? `Link, ${new URL(f.link).hostname.replace(/^www\./, "")}` : `${f.padhant ? "Padhant video" : kindOf(f.type)}, ${size(f.size)}`].filter(Boolean).join(", ");

/** The kinds My files can be narrowed to. Images are with the files. */
export const FILE_KINDS = [
  ["document", "Files"],
  ["padhant", "Padhant"],
  ["video", "Videos"],
  ["audio", "Audio"],
  ["link", "Links"],
] as const;
export type FileKind = (typeof FILE_KINDS)[number][0];
function fileKind(f: PortalFile): FileKind {
  const media = mediaOf(f);
  return f.link ? "link" : f.padhant ? "padhant" : media === "video" || media === "audio" ? media : "document";
}

/** Other ways of writing what a file is sorted under, so that a search finds it either way. */
const ALSO: Record<string, string> = { Bharatanatyam: "bharatnatyam", "1st year": "first", "2nd year": "second", "3rd year": "third", "4th year": "fourth", "5th year": "fifth" };
/** For narrowing My files to those with no dance form, or no year, chosen yet. */
export const UNSORTED = "none";

/** The files that have every word typed, in any order, in their name, kind, dance form or year. */
export function findFiles(files: PortalFile[], words: string, only: { kind?: FileKind | ""; form?: string; level?: string } = {}) {
  const all = words.toLowerCase().split(/\s+/).filter(Boolean);
  const fits = (want: string | undefined, has: string[]) => !want || (want === UNSORTED ? !has.length : has.includes(want));
  return files.filter((f) => {
    const sorted = [...(f.forms ?? []), ...(f.levels ?? [])];
    const text = [f.name, about(f), ...sorted, ...sorted.map((x) => ALSO[x])].join(" ").toLowerCase();
    return (!only.kind || fileKind(f) === only.kind) && fits(only.form, f.forms ?? []) && fits(only.level, f.levels ?? []) && all.every((w) => text.includes(w));
  });
}

const MEDIA_ICONS = { photo: "photo", video: "video", audio: "audio", document: "file", link: "link" } as const;

/** The tabs, in order, with what each is called. */
const TABS = [
  ["document", "Files"],
  ["photo", "Images"],
  ["video", "Videos"],
  ["audio", "Audio"],
  ["theory", "Theory"],
] as const;
type Tab = (typeof TABS)[number][0];
/** The tab last open in each class, for coming back from a Hub page. Forgotten when the app is closed. */
const lastTab = new Map<string, Tab>();

/**
 * What the teacher added, one kind at a time. Opens on the videos when there are any, as the class
 * itself is usually one. `onPlay` runs whenever a video starts.
 */
export function MediaTabs({ id, files, theory, onPlay }: { id: string; files: PortalFile[]; theory: PageLink[]; onPlay?: () => void }) {
  const [picked, setPicked] = useState<Tab | undefined>(() => lastTab.get(id));
  const box = useRef<HTMLDivElement>(null);
  const of = (m: Media) => files.filter((f) => (f.link ? m === "document" : mediaOf(f) === m) && f.url);
  const has = TABS.map(([m]) => m).filter((m) => (m === "theory" ? theory : of(m)).length);
  if (!has.length) return null;
  const shown = picked && has.includes(picked) ? picked : has.includes("video") ? "video" : has[0];
  const photos = of("photo");

  const open = (m: Tab) => {
    // Nothing keeps playing where its controls can't be seen. It stays where it was for coming back.
    if (m !== shown) box.current?.querySelectorAll<HTMLMediaElement>("video, audio").forEach((x) => x.pause());
    lastTab.set(id, m);
    setPicked(m);
  };

  return (
    <div ref={box} className="ap-media">
      <div className="ap-seg" role="group" aria-label="Files, images, videos, audio or theory">
        {TABS.map(([m, name]) => (
          <button key={m} type="button" aria-pressed={shown === m} disabled={!has.includes(m)} onClick={() => open(m)}>
            {name}
          </button>
        ))}
      </div>
      <div hidden={shown !== "document"}>
        <Files files={of("document")} />
      </div>
      <div hidden={shown !== "photo"} className="ap-photos" data-one={photos.length === 1 || undefined}>
        {photos.map((f) => (
          <a key={f.id} href={f.url} target="_blank" rel="noreferrer">
            <img src={f.url} alt={title(f)} loading="lazy" />
          </a>
        ))}
      </div>
      <div hidden={shown !== "video"} className="ap-videos" onPlayCapture={onPlay} onContextMenu={(e) => e.preventDefault()}>
        {of("video").map((f) => (
          <figure key={f.id}>
            <VideoPlayer src={f.url!} title={f.name} />
            <figcaption>{title(f)}</figcaption>
          </figure>
        ))}
      </div>
      <div hidden={shown !== "audio"} className="ap-videos">
        {of("audio").map((f) => (
          <AudioPlayer key={f.id} src={f.url!} title={title(f)} />
        ))}
      </div>
      <div hidden={shown !== "theory"}>
        <Theory links={theory} />
      </div>
    </div>
  );
}

/** Theory or practical. With `has`, a kind that has no topics can't be opened. */
export function Kinds({ kind, has, onKind }: { kind: Kind; has?: Kind[]; onKind: (kind: Kind) => void }) {
  return (
    <div className="ap-seg" role="group" aria-label="Theory or practical">
      {KINDS.map((k) => (
        <button key={k} type="button" aria-pressed={kind === k} disabled={has && !has.includes(k)} onClick={() => onKind(k)}>
          {KIND_NAMES[k]}
        </button>
      ))}
    </div>
  );
}

/** Pages of Navaras, opened in the app's own screens. One the app has no screen for opens on the website. */
export function Theory({ links, onRemove }: { links: PageLink[]; onRemove?: (path: string) => void }) {
  if (!links.length) return null;
  return (
    <ul className="ap-files">
      {links.map((l) => {
        const to = l.path.startsWith(`${APP_PATH}/`) ? l.path : toApp(l.path);
        return (
          <li key={l.path}>
            <Link href={to ?? l.path} target={onRemove || !to ? "_blank" : undefined}>
              <Icon name={to?.startsWith(APP_HUB) ? "hub" : to?.startsWith(APP_TALA) ? "tala" : "link"} size={23} />
              <span>
                <strong>{l.title}</strong>
                <small>{l.note}</small>
              </span>
              {!onRemove && <Icon name="next" size={18} />}
            </Link>
            {onRemove && (
              <button type="button" className="ap-round ap-round--clear" aria-label={`Remove ${l.title}`} onClick={() => onRemove(l.path)}>
                <Icon name="close" size={18} width={2.4} />
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Files and links to open. A link to Navaras opens in the app's own screen for it. */
export function Files({ files, onRemove, onEdit }: { files: PortalFile[]; onRemove?: (id: string) => void; onEdit?: (f: PortalFile) => void }) {
  if (!files.length) return null;
  return (
    <ul className="ap-files">
      {files.map((f) => {
        const plain = !onRemove && !onEdit;
        const screen = plain && f.link ? toApp(navarasPath(f.link) ?? "") : null;
        const words = (
          <>
            <Icon name={MEDIA_ICONS[f.link ? "link" : (mediaOf(f) ?? "document")]} size={23} />
            <span>
              <strong>{f.name}</strong>
              <small>{about(f)}</small>
            </span>
          </>
        );
        return (
          <li key={f.id}>
            {screen ? (
              <Link href={screen}>
                {words}
                <Icon name="next" size={18} />
              </Link>
            ) : f.url ? (
              <a href={f.url} target="_blank" rel="noreferrer">
                {words}
                {plain && <Icon name="next" size={18} />}
              </a>
            ) : (
              <div>{words}</div>
            )}
            {onRemove && (
              <button type="button" className="ap-round ap-round--clear" aria-label={`Remove ${f.name}`} onClick={() => onRemove(f.id)}>
                <Icon name="close" size={18} width={2.4} />
              </button>
            )}
            {onEdit && (
              <button type="button" className="ap-round ap-round--clear" aria-label={`Change ${f.name}`} onClick={() => onEdit(f)}>
                <Icon name="pen" size={19} />
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export const monthOf = (date: string) => date.slice(0, 7);
/** "December", with the year when it isn't this one. */
export function monthName(month: string) {
  const d = dateOf(`${month}-01`);
  return d.toLocaleDateString("en-IN", d.getFullYear() === new Date().getFullYear() ? { month: "long" } : { month: "long", year: "numeric" });
}
export const shortDay = (date: string) => dateOf(date).toLocaleDateString("en-IN", { day: "numeric", month: "long" });

/** "Today", "Tomorrow" or the day's name, and the hour, in the time of whoever is looking. */
export function dayName(at: number) {
  const day = dayOf(at);
  const now = today();
  return day === now ? "Today" : day === shift(now, 1) ? "Tomorrow" : longDay(day);
}
export const hourOf = (at: number) => new Date(at).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
/** YYYY-MM-DD here, for a moment in time. */
export const dayOf = (at: number) => today(new Date(at));

/** One button for each month that has classes, newest first, then all of them. `month` is "" for all. */
export function Months({ classes, month, onMonth }: { classes: { date: string }[]; month: string; onMonth: (month: string) => void }) {
  const months = [...new Set(classes.map((c) => monthOf(c.date)))].sort().reverse();
  return (
    <div className="ap-chips ap-chips--slide" role="group" aria-label="Month">
      {months.map((m) => (
        <button key={m} type="button" aria-pressed={month === m} onClick={() => onMonth(m)}>
          {monthName(m)}
        </button>
      ))}
      <button type="button" aria-pressed={!month} onClick={() => onMonth("")}>
        All months
      </button>
    </div>
  );
}

/** A class in a list: its day as a tile, then its name. */
export function ClassRow({ href, date, title, note, tag }: { href: string; date: string; title: string; note: string; tag?: string }) {
  const d = dateOf(date);
  return (
    <Link href={href} className="ap-classrow">
      <span className="ap-classrow__day">
        <strong>{d.getDate()}</strong>
        <small>{d.toLocaleDateString("en-IN", { month: "short" })}</small>
      </span>
      <span>
        <strong>{title}</strong>
        <small>{note}</small>
        {tag && <b className="ap-tag">{tag}</b>}
      </span>
      <Icon name="next" size={18} />
    </Link>
  );
}
