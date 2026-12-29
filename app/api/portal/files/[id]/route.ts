import { asTeacher, discardFile } from "@/lib/portal/store";

type Params = { params: Promise<{ id: string }> };

/** Deletes a file that was uploaded but not kept. One a class or syllabus uses stays. */
export const DELETE = (req: Request, { params }: Params) => asTeacher(req, "That file couldn’t be deleted.", async () => discardFile((await params).id));
