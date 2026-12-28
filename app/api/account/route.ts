import { adminAuth, firestore } from "@/lib/firebase-admin";
import { json, learnerId } from "@/lib/learner/abhyas-store";

export const dynamic = "force-dynamic";

/**
 * Deletes the logged-in learner's own account: their details, progress and journal, then the login itself.
 * The login goes last, so if anything fails they can still log in and try again. The newsletter is a
 * separate choice (see the privacy policy), so it isn't touched.
 */
export async function DELETE(req: Request) {
  const uid = await learnerId(req);
  if (uid instanceof Response) return uid;
  try {
    await firestore().recursiveDelete(firestore().collection("learners").doc(uid));
    await adminAuth().deleteUser(uid);
    return json({ ok: true });
  } catch (e) {
    console.error("Deleting an account failed", e);
    return json({ error: "Your account couldn’t be fully deleted. Please try again." }, 500);
  }
}
