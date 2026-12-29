import { Suspense } from "react";
import { TeachStudent } from "@/components/app/portal/TeacherScreens";

export const metadata = { title: "Student" };

export default function TeachStudentScreen() {
  return (
    <Suspense>
      <TeachStudent />
    </Suspense>
  );
}
