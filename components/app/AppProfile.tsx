"use client";

import Link from "next/link";
import { useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { useLearner } from "@/components/hub/LearnerProvider";
import { saveLook } from "@/lib/app/look";
import { APP_ABOUT, APP_PROFILE, appLogin } from "@/lib/app/paths";
import { NAME_LIMIT, type Learner } from "@/lib/learner/types";
import { Icon } from "./icons";
import { Notice } from "./parts";

const LOOKS = [
  { value: "light", label: "Light mode", icon: "sun" },
  { value: "dark", label: "Dark mode", icon: "moon" },
] as const;

/** The look on the screen, whichever button chose it; null until the page is running. */
const useLook = () =>
  useSyncExternalStore(
    (changed) => {
      const seen = new MutationObserver(changed);
      seen.observe(document.documentElement, { attributeFilter: ["data-app-mode"] });
      return () => seen.disconnect();
    },
    () => document.documentElement.dataset.appMode ?? null,
    () => null,
  );

/** The learner's account: their name, how the app looks, logging out and deleting it all. */
export default function AppProfile() {
  const { ready, learner, signOut } = useLearner();
  const look = useLook();
  const [deleted, setDeleted] = useState(false);

  return (
    <div className="ap-page ap-profile">
      <header className="ap-profile__who">
        <span>
          <Icon name="user" size={32} />
        </span>
        <div>
          <h1 className="ap-title">{learner?.name ? `Namaste, ${learner.name.split(" ")[0]}` : "Namaste"}</h1>
          <span className="ap-quiet">{!ready ? " " : learner ? learner.email : "You’re not logged in"}</span>
        </div>
      </header>

      {deleted && !learner && (
        <div role="status">
          <Notice title="Your account is deleted">
            <span>Your progress, quiz scores and practice journal are gone. You’re welcome back any time.</span>
          </Notice>
        </div>
      )}

      {ready && !learner && (
        <section className="ap-streak">
          <strong>Log in to save your progress, take the quizzes and keep your practice journal. It’s free.</strong>
          <Link href={appLogin(APP_PROFILE)} className="ap-btn ap-btn--big">
            Log in
          </Link>
        </section>
      )}

      {learner && <NameForm key={learner.id} learner={learner} />}

      <section>
        <h2>Light or dark</h2>
        <div className="ap-seg" role="group" aria-label="Light or dark">
          {LOOKS.map((l) => (
            <button key={l.value} type="button" aria-pressed={look === l.value} onClick={() => saveLook(l.value)}>
              <Icon name={l.icon} size={19} />
              {l.label}
            </button>
          ))}
        </div>
      </section>

      {/* A laptop has it in the side menu. */}
      <div className="ap-rows ap-rows--icons ap-profile__about">
        <Link href={APP_ABOUT}>
          <Icon name="info" size={23} />
          <span>
            <strong>About us</strong>
            <small>Classes, weddings, dresses and contact</small>
          </span>
          <Icon name="next" size={18} />
        </Link>
      </div>

      {learner && (
        <section>
          <h2>Your account</h2>
          <div className="ap-profile__account">
            <button type="button" className="ap-btn ap-btn--soft" onClick={() => void signOut()}>
              <Icon name="out" size={20} />
              Log out
            </button>
            <DeleteAccount email={learner.email} onDeleted={() => setDeleted(true)} />
          </div>
        </section>
      )}
    </div>
  );
}

function NameForm({ learner }: { learner: Learner }) {
  const { rename } = useLearner();
  const [name, setName] = useState(learner.name);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const clean = name.trim().replace(/\s+/g, " ");

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!clean || clean === learner.name) return;
    setBusy(true);
    setNote(null);
    try {
      await rename(clean);
      setName(clean);
      setNote({ ok: true, text: "Your name is saved." });
    } catch (err) {
      setNote({ ok: false, text: (err as Error).message });
    }
    setBusy(false);
  };

  return (
    <section>
      <h2>
        <label htmlFor="ap-name">Your name</label>
      </h2>
      <form className="ap-name" onSubmit={save}>
        <input
          id="ap-name"
          type="text"
          autoComplete="name"
          required
          maxLength={NAME_LIMIT}
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setNote(null);
          }}
        />
        <button type="submit" className="ap-btn" disabled={busy || !clean || clean === learner.name}>
          {busy ? "Saving…" : "Save"}
        </button>
      </form>
      <p role="status" className={note && !note.ok ? "ap-error" : "ap-quiet"}>
        {note?.text}
      </p>
    </section>
  );
}

function DeleteAccount({ email, onDeleted }: { email: string; onDeleted: () => void }) {
  const { deleteAccount } = useLearner();
  const ask = useRef<HTMLDialogElement>(null);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const sure = typed.trim().toLowerCase() === "delete";

  const remove = async (e: FormEvent) => {
    e.preventDefault();
    if (!sure || busy) return;
    setBusy(true);
    setError("");
    try {
      await deleteAccount();
      onDeleted();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <>
      <button
        type="button"
        className="ap-btn ap-btn--soft ap-profile__delete"
        onClick={() => {
          setTyped("");
          setError("");
          ask.current?.showModal();
        }}
      >
        <Icon name="trash" size={20} />
        Delete account
      </button>
      <dialog ref={ask} className="ap-ask" aria-labelledby="ap-delete" onCancel={(e) => busy && e.preventDefault()}>
        <h2 id="ap-delete">Delete your account?</h2>
        <p>
          {email && <strong>{email}</strong>} Your name, chapters read, quiz scores and whole practice journal will be deleted. This can’t be undone.
        </p>
        <p>
          The newsletter is separate. To stop it, <a href="/contact">contact us</a>.
        </p>
        <form onSubmit={remove}>
          <label>
            <span className="ap-label">Type “delete” to confirm</span>
            <input type="text" autoComplete="off" autoCapitalize="none" spellCheck={false} value={typed} disabled={busy} onChange={(e) => setTyped(e.target.value)} />
          </label>
          {error && (
            <p role="alert" className="ap-error">
              {error}
            </p>
          )}
          <button type="submit" className="ap-btn ap-btn--big ap-btn--soft ap-profile__delete" disabled={!sure || busy}>
            {busy ? "Deleting…" : "Delete my account"}
          </button>
          <button type="button" className="ap-btn ap-btn--big" disabled={busy} onClick={() => ask.current?.close()}>
            Keep my account
          </button>
        </form>
      </dialog>
    </>
  );
}
