"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { LearnerError, useLearner } from "@/components/hub/LearnerProvider";
import { markWelcomed } from "@/lib/app/look";
import { APP_PATH } from "@/lib/app/paths";
import { WIDE, img } from "@/lib/img";
import { GoogleIcon } from "./icons";

/** Only the app's own screens, never an address from outside. */
const safeNext = (next: string | null) => (next && (next === APP_PATH || next.startsWith(`${APP_PATH}/`) || next.startsWith(`${APP_PATH}?`)) ? next : APP_PATH);

/** The first thing the app shows, and where every "Log in" leads. */
export default function AppWelcome({ picture }: { picture?: string }) {
  const params = useSearchParams();
  const router = useRouter();
  const { ready, learner, signInWithGoogle } = useLearner();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const next = safeNext(params.get("next"));

  useEffect(() => {
    if (!ready || !learner) return;
    markWelcomed();
    router.replace(next);
  }, [ready, learner, next, router]);

  const logIn = async () => {
    setError("");
    setBusy(true);
    try {
      await signInWithGoogle();
    } catch (e) {
      setError(e instanceof LearnerError ? e.message : "Something went wrong. Please try again.");
      setBusy(false);
    }
  };

  return (
    <div className="ap-welcome">
      <div className="ap-welcome__art">{picture && <img {...img(picture, "(max-width: 899px) 100vw, 56vw", WIDE)} alt="A sage writing while a dancer performs" fetchPriority="high" />}</div>
      <div className="ap-welcome__text">
        <span className="ap-welcome__brand">
          <img src="/images/logo.png" alt="" width={56} height={56} />
          Navaras
        </span>
        <h1>Learn the Natyashastra. Keep time in every tala.</h1>
        <p className="ap-quiet">Log in to save your progress, take the quizzes and keep your practice journal.</p>
        {error && (
          <p role="alert" className="ap-error">
            {error}
          </p>
        )}
        <button type="button" className="ap-btn ap-btn--big" disabled={busy || !ready || Boolean(learner)} onClick={() => void logIn()}>
          <span className="ap-welcome__g">
            <GoogleIcon />
          </span>
          {busy ? "Please wait…" : "Continue with Google"}
        </button>
        <Link href={next.startsWith(`${APP_PATH}/abhyas`) ? APP_PATH : next} replace className="ap-btn ap-btn--big ap-btn--soft" onClick={markWelcomed}>
          Look around first
        </Link>
        <p className="ap-welcome__terms">
          By continuing with Google you agree to our <a href="/terms">Terms</a> and <a href="/privacy">Privacy policy</a>.
        </p>
      </div>
    </div>
  );
}
