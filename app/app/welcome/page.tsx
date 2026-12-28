import { Suspense } from "react";
import AppWelcome from "@/components/app/AppWelcome";
import { getPublicHub } from "@/lib/content/store";

export const metadata = { title: "Welcome" };
export const revalidate = 60;

export default async function WelcomeScreen() {
  const { sections } = await getPublicHub();
  // The sage and the dancer; if that section is ever renamed, the first section with a picture.
  const picture = (sections.find((s) => s.slug === "deep-dive-into-ancient-texts" && s.img) ?? sections.find((s) => s.img))?.img;
  return (
    <Suspense>
      <AppWelcome picture={picture} />
    </Suspense>
  );
}
