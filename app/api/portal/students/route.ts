import { addStudent, asTeacher } from "@/lib/portal/store";

/** Adds a student by the email they log in with. */
export const POST = (req: Request) => asTeacher(req, "That student couldn’t be added. Please try again.", async () => addStudent(await req.json().catch(() => null)));
