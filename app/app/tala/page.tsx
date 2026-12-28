import { Suspense } from "react";
import AppTala from "@/components/app/AppTala";

export const metadata = { title: "Tala metronome" };

export default function TalaScreen() {
  return (
    <Suspense>
      <AppTala />
    </Suspense>
  );
}
