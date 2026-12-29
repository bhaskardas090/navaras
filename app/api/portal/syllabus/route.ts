import { asTeacher, giveSyllabus } from "@/lib/portal/store";

/** Gives one syllabus to each student chosen. */
export const PUT = (req: Request) => asTeacher(req, "That syllabus couldn’t be saved. Please try again.", async () => giveSyllabus(await req.json().catch(() => null)));
