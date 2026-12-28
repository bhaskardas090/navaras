import { Suspense } from "react";
import AppAbhyas from "@/components/app/AppAbhyas";

export const metadata = { title: "Abhyas" };

export default function AbhyasScreen() {
  return (
    <Suspense>
      <AppAbhyas />
    </Suspense>
  );
}
