import { asTeacher, startUpload } from "@/lib/portal/store";

/** Opens an upload that the teacher's browser then sends straight to Storage, as a video is too big to pass through here. */
export const POST = (req: Request) =>
  asTeacher(req, "That file couldn’t be uploaded. Please try again.", async () => startUpload(await req.json().catch(() => null), req.headers.get("origin") ?? new URL(req.url).origin));
