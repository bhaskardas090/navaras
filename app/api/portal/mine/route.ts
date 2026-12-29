import { json } from "@/lib/learner/abhyas-store";
import { noteActivity, person } from "@/lib/portal/store";

/** A student ticks homework or opens a recording. */
export async function POST(req: Request) {
  try {
    const who = await person(req);
    if (who instanceof Response) return who;
    if (who.role !== "student") return json({ error: "Only a student can do this." }, 403);
    const out = await noteActivity(who, await req.json().catch(() => null));
    return typeof out === "string" ? json({ error: out }, 400) : json({ ok: true });
  } catch (e) {
    console.error(e);
    return json({ error: "That couldn’t be saved. Please try again." }, 500);
  }
}
