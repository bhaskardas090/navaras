"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useLearner } from "@/components/hub/LearnerProvider";
import { abhyas } from "@/lib/learner/abhyas-client";
import type { Entry } from "@/lib/learner/journal";

type Journal = {
  /** Newest first; null until they have loaded. */
  entries: Entry[] | null;
  error: string;
  reload: () => void;
  /** Puts a saved entry in its place. */
  put: (e: Entry) => void;
  drop: (id: string) => void;
};

const JournalContext = createContext<Journal | null>(null);

export function useJournal(): Journal {
  const ctx = useContext(JournalContext);
  if (!ctx) throw new Error("useJournal must be used inside <JournalProvider>.");
  return ctx;
}

/** The learner's practice entries, loaded once and shared by Home and Abhyas. */
export default function JournalProvider({ children }: { children: React.ReactNode }) {
  const { learner } = useLearner();
  const id = learner?.id;
  const [entries, setEntries] = useState<Entry[] | null>(null);
  const [error, setError] = useState("");
  const [tries, setTries] = useState(0);

  useEffect(() => {
    setEntries(null);
    setError("");
    if (!id) return;
    let left = false;
    abhyas
      .list()
      .then((list) => !left && setEntries(list))
      .catch((e: Error) => !left && setError(e.message));
    return () => {
      left = true;
    };
  }, [id, tries]);

  const reload = useCallback(() => setTries((n) => n + 1), []);
  const put = useCallback(
    (e: Entry) => setEntries((prev) => [...(prev ?? []).filter((x) => x.id !== e.id), e].sort((a, b) => (a.date === b.date ? b.created - a.created : a.date < b.date ? 1 : -1))),
    [],
  );
  const drop = useCallback((gone: string) => setEntries((prev) => (prev ?? []).filter((x) => x.id !== gone)), []);
  const value = useMemo(() => ({ entries, error, reload, put, drop }), [entries, error, reload, put, drop]);
  return <JournalContext.Provider value={value}>{children}</JournalContext.Provider>;
}
