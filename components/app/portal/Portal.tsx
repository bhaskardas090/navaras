"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useLearner } from "@/components/hub/LearnerProvider";
import { portal } from "@/lib/portal/client";
import type { Portal, PortalFile } from "@/lib/portal/types";

type Ctx = {
  /** Null until it has loaded, and while nobody is logged in. */
  data: Portal | null;
  error: string;
  /** Whether My class is shown. Only decides what is on the screen: the server checks every request itself. */
  member: boolean;
  /** Loads it all again, keeping what is on the screen until the new copy arrives. */
  reload: () => Promise<void>;
  /** A student's tick or opened recording: shown at once, then saved. */
  note: (id: string, what: { done?: string[]; watched?: true }) => void;
  /** The teacher's tick on a student's topic: shown at once, then saved. */
  mark: (student: string, topic: string, learnt: boolean) => void;
};

const PortalContext = createContext<Ctx | null>(null);

export function usePortal(): Ctx {
  const ctx = useContext(PortalContext);
  if (!ctx) throw new Error("usePortal must be used inside <PortalProvider>.");
  return ctx;
}

/** Remembers that this person has My class, so that its tab is there straight away the next time. */
const KEY = "navaras:app-class";
const remembered = (id: string) => {
  try {
    return localStorage.getItem(KEY) === id;
  } catch {
    return false;
  }
};
const remember = (id: string | null) => {
  try {
    if (id) localStorage.setItem(KEY, id);
    else localStorage.removeItem(KEY);
  } catch {}
};

/** File links last 6 hours on the server. They are kept for less, so that one never runs out soon after it is shown. */
const KEEP_LINK_MS = 4 * 3_600_000;
type Links = Map<string, { url: string; at: number }>;

/** Every load brings new links to the same files. Keeping the ones on the screen lets a playing video carry on. */
function keepLinks(next: Portal, links: Links) {
  const now = Date.now();
  const fix = (files: PortalFile[]) =>
    files.forEach((f) => {
      if (!f.url) return;
      const had = links.get(f.id);
      if (had && now - had.at < KEEP_LINK_MS) f.url = had.url;
      else links.set(f.id, { url: f.url, at: now });
    });
  if (!next.role) return;
  next.classes.forEach((c) => fix(c.files));
  if (next.role === "student") fix(next.syllabus?.files ?? []);
  else {
    Object.values(next.syllabi).forEach((x) => fix(x.files));
    fix(next.library);
  }
}

/** Coming back to the app after this long brings anything new. */
const STALE_MS = 60_000;

export default function PortalProvider({ children }: { children: React.ReactNode }) {
  const { ready, learner } = useLearner();
  const id = learner?.id;
  const [data, setData] = useState<Portal | null>(null);
  const [error, setError] = useState("");
  const [hint, setHint] = useState(false);
  /** Whose data is wanted, so an answer for someone who has logged out is dropped. */
  const wanted = useRef<string | undefined>(undefined);
  const loadedAt = useRef(0);
  const links = useRef<Links>(new Map());
  /** Only the latest load counts: an earlier one may have been answered before a change. */
  const turn = useRef(0);

  const reload = useCallback(async () => {
    const who = wanted.current;
    if (!who) return;
    const mine = ++turn.current;
    try {
      const next = await portal.load();
      if (wanted.current !== who || turn.current !== mine) return;
      keepLinks(next, links.current);
      loadedAt.current = Date.now();
      setError("");
      setData(next);
      setHint(Boolean(next.role));
      remember(next.role ? who : null);
    } catch (e) {
      if (wanted.current === who && turn.current === mine) setError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    wanted.current = id;
    loadedAt.current = 0;
    links.current.clear();
    setData(null);
    setError("");
    setHint(Boolean(id) && remembered(id!));
    if (id) void reload();
    else if (ready) remember(null);
  }, [id, ready, reload]);

  useEffect(() => {
    const back = () => {
      if (document.visibilityState === "visible" && loadedAt.current && Date.now() - loadedAt.current > STALE_MS) void reload();
    };
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, [reload]);

  const mark = useCallback(
    (student: string, topic: string, learnt: boolean) => {
      setError("");
      setData((d) => {
        const s = d?.role === "teacher" ? d.syllabi[student] : undefined;
        if (d?.role !== "teacher" || !s) return d;
        return { ...d, syllabi: { ...d.syllabi, [student]: { ...s, topics: s.topics.map((t) => (t.id === topic ? { ...t, learnt } : t)) } } };
      });
      portal.markTopic(student, topic, learnt).catch(async (e: Error) => {
        // Shows what is really saved, then why.
        await reload();
        setError(e.message);
      });
    },
    [reload],
  );

  const note = useCallback(
    (classId: string, what: { done?: string[]; watched?: true }) => {
      setData((d) =>
        d?.role === "student"
          ? {
              ...d,
              done: what.done ? { ...d.done, [classId]: what.done } : d.done,
              watched: what.watched ? { ...d.watched, [classId]: Date.now() } : d.watched,
            }
          : d,
      );
      portal.note(classId, what).catch((e: Error) => {
        setError(e.message);
        void reload();
      });
    },
    [reload],
  );

  const value = useMemo(() => ({ data, error, member: data ? Boolean(data.role) : hint, reload, note, mark }), [data, error, hint, reload, note, mark]);
  return <PortalContext.Provider value={value}>{children}</PortalContext.Provider>;
}
