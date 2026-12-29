import { asTeacher, removeStudent, renameStudent, setNext, validId } from "@/lib/portal/store";

type Params = { params: Promise<{ id: string }> };
const LOST = "That student wasn’t found.";

export const PUT = (req: Request, { params }: Params) =>
  asTeacher(req, "That name couldn’t be saved. Please try again.", async () => {
    const { id } = await params;
    return validId(id) ? renameStudent(id, await req.json().catch(() => null)) : LOST;
  });

/** Sets or takes away the student's next class. */
export const PATCH = (req: Request, { params }: Params) =>
  asTeacher(req, "The next class couldn’t be saved. Please try again.", async () => {
    const { id } = await params;
    return validId(id) ? setNext(id, await req.json().catch(() => null)) : LOST;
  });

export const DELETE = (req: Request, { params }: Params) =>
  asTeacher(req, "That student couldn’t be removed. Please try again.", async () => {
    const { id } = await params;
    return validId(id) ? removeStudent(id) : LOST;
  });
