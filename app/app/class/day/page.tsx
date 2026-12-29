import { Suspense } from "react";
import { ClassDay } from "@/components/app/portal/StudentScreens";

export const metadata = { title: "Class" };

export default function ClassDayScreen() {
  return (
    <Suspense>
      <ClassDay />
    </Suspense>
  );
}
