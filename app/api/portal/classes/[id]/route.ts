import { asTeacher, removeClass, saveClass, validId } from "@/lib/portal/store";

type Params = { params: Promise<{ id: string }> };
const LOST = "That class wasn’t found.";

export const PUT = (req: Request, { params }: Params) =>
  asTeacher(req, "That class couldn’t be saved. Please try again.", async () => {
    const { id } = await params;
    return validId(id) ? saveClass(id, await req.json().catch(() => null)) : LOST;
  });

export const DELETE = (req: Request, { params }: Params) =>
  asTeacher(req, "That class couldn’t be deleted. Please try again.", async () => {
    const { id } = await params;
    return validId(id) ? removeClass(id) : LOST;
  });
