import { FirebaseError } from "firebase/app";
import { GoogleAuthProvider, signInWithPopup, signOut, updateProfile, type User } from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import { LearnerError, emptyProgress, type Learner, type LearnerBackend, type Progress } from "./types";

/**
 * Accounts live in Firebase Authentication. Firestore holds the rest:
 *   learners/{uid}                   name, email, phone
 *   learners/{uid}/private/progress  the learner's `Progress`
 */

const profileRef = (uid: string) => doc(db, "learners", uid);
const progressRef = (uid: string) => doc(db, "learners", uid, "private", "progress");

const LOAD_TIMEOUT_MS = 8000;

const MESSAGES: Record<string, string> = {
  "auth/popup-closed-by-user": "Google sign-in was closed before it finished.",
  "auth/cancelled-popup-request": "Google sign-in was closed before it finished.",
  "auth/popup-blocked": "Your browser blocked the Google window. Allow pop-ups and try again.",
  "auth/too-many-requests": "Too many attempts. Please wait a while and try again.",
  // Firebase keeps a list of the addresses it lets people log in from; a test address is not on it.
  "auth/unauthorized-domain": "Google login isn’t allowed at this web address. Open www.navaras.in to log in.",
  "auth/network-request-failed": "Check your connection and try again.",
};

/** Runs a Firebase call, turning its errors into messages the auth form can show. */
async function guarded<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    if (!(e instanceof FirebaseError)) throw e;
    if (!MESSAGES[e.code]) console.error(e);
    throw new LearnerError(MESSAGES[e.code] ?? "Something went wrong. Please try again.");
  }
}

const learnerFor = (user: User): Learner => ({
  id: user.uid,
  name: user.displayName ?? "",
  email: user.email ?? "",
  phone: user.phoneNumber ?? "",
});

/** How long a login waits for the saved name. */
const NAME_TIMEOUT_MS = 3000;

/**
 * Being logged in only depends on Auth, so a failed profile load or save must not fail the login.
 * A name the learner chose is kept, even if logging in brought back the one on their Google account.
 */
async function signedIn(user: User): Promise<Learner> {
  const { id, ...profile } = learnerFor(user);
  try {
    const late = new Promise<never>((_, reject) => {
      setTimeout(() => reject(new Error("Timed out loading the saved name.")), NAME_TIMEOUT_MS);
    });
    const saved = (await Promise.race([getDoc(profileRef(id)), late])).data()?.name as string | undefined;
    if (saved && saved !== profile.name) {
      profile.name = saved;
      updateProfile(user, { displayName: saved }).catch(console.error);
    }
    setDoc(profileRef(id), profile).catch(console.error);
  } catch (e) {
    // Not saved now, as that could replace the chosen name.
    console.error(e);
  }
  return { id, ...profile };
}

export const firebaseBackend: LearnerBackend = {
  async current() {
    await auth.authStateReady();
    return auth.currentUser && learnerFor(auth.currentUser);
  },

  signInWithGoogle: () => guarded(async () => await signedIn((await signInWithPopup(auth, new GoogleAuthProvider())).user)),

  async signOut() {
    await signOut(auth);
  },

  rename: (learner, name) =>
    guarded(async () => {
      const user = auth.currentUser;
      if (!user) throw new LearnerError("Please log in again.");
      const { id, ...profile } = { ...learner, name };
      await setDoc(profileRef(id), profile);
      await updateProfile(user, { displayName: name });
      return { id, ...profile };
    }),

  async deleteAccount() {
    const user = auth.currentUser;
    if (!user) throw new LearnerError("Please log in again.");
    let res: Response;
    try {
      res = await fetch("/api/account", { method: "DELETE", headers: { Authorization: `Bearer ${await user.getIdToken()}` } });
    } catch (e) {
      console.error(e);
      throw new LearnerError("Check your connection and try again.");
    }
    if (!res.ok) {
      const { error } = (await res.json().catch(() => ({}))) as { error?: string };
      throw new LearnerError(error ?? "Something went wrong. Please try again.");
    }
    await signOut(auth);
  },

  async loadProgress(learner) {
    // Firestore retries forever when it can't reach the database, so give up rather than wait.
    const timeout = new Promise<never>((_, reject) => {
      setTimeout(() => reject(new Error("Timed out loading progress.")), LOAD_TIMEOUT_MS);
    });
    const snap = await Promise.race([getDoc(progressRef(learner.id)), timeout]);
    return { ...emptyProgress(), ...(snap.data() as Partial<Progress> | undefined) };
  },

  async saveProgress(learner, progress) {
    try {
      await setDoc(progressRef(learner.id), progress);
    } catch (e) {
      console.error(e);
    }
  },
};
