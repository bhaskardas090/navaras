import { addClass, asTeacher } from "@/lib/portal/store";

export const POST = (req: Request) => asTeacher(req, "That class couldn’t be saved. Please try again.", async () => addClass(await req.json().catch(() => null)));
