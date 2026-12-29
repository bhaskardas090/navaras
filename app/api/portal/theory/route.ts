import { asTeacher, findTheory } from "@/lib/portal/store";

/** Looks up the page a pasted link leads to, so that only real Navaras pages can be added. */
export const POST = (req: Request) => asTeacher(req, "That link couldn’t be checked. Please try again.", async () => findTheory(await req.json().catch(() => null), req.headers.get("host") ?? ""));
