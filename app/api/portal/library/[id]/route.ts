import { asTeacher, changeFile, forgetFile } from "@/lib/portal/store";

type Params = { params: Promise<{ id: string }> };

export const PUT = (req: Request, { params }: Params) => asTeacher(req, "That couldn’t be saved. Please try again.", async () => changeFile((await params).id, await req.json().catch(() => null)));

/** Takes a file out of My files. A class or syllabus that has it keeps it. */
export const DELETE = (req: Request, { params }: Params) => asTeacher(req, "That couldn’t be removed. Please try again.", async () => forgetFile((await params).id));
