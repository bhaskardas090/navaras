import { asTeacher, keepFile } from "@/lib/portal/store";

/** Adds an uploaded file or a link to the teacher's My files. */
export const POST = (req: Request) => asTeacher(req, "That couldn’t be added to My files. Please try again.", async () => keepFile(await req.json().catch(() => null)));
