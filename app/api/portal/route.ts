import { json } from "@/lib/learner/abhyas-store";
import { person, portalFor } from "@/lib/portal/store";

export const dynamic = "force-dynamic";

/** Whether the person logged in is the teacher, a student or neither, with everything they may see. */
export async function GET(req: Request) {
  try {
    const who = await person(req);
    return who instanceof Response ? who : json(await portalFor(who));
  } catch (e) {
    console.error(e);
    return json({ error: "Your class couldn’t be loaded. Please try again." }, 500);
  }
}
