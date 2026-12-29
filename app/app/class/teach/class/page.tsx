import { Suspense } from "react";
import TeachClass from "@/components/app/portal/ClassForm";

export const metadata = { title: "Add a class" };

export default function TeachClassScreen() {
  return (
    <Suspense>
      <TeachClass />
    </Suspense>
  );
}
