import { asTeacher, changeTopics } from "@/lib/portal/store";

type Params = { params: Promise<{ id: string }> };

/** Marks one topic of a student's syllabus as learnt or not, or adds topics to it. */
export const PATCH = (req: Request, { params }: Params) => asTeacher(req, "That couldn’t be saved. Please try again.", async () => changeTopics((await params).id, await req.json().catch(() => null)));
