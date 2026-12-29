import { Suspense } from "react";
import TeachSyllabus from "@/components/app/portal/SyllabusForm";

export const metadata = { title: "Upload a syllabus" };

export default function TeachSyllabusScreen() {
  return (
    <Suspense>
      <TeachSyllabus />
    </Suspense>
  );
}
