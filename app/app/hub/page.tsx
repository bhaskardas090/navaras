import AppHub from "@/components/app/AppHub";
import { summarize } from "@/lib/content/hub";
import { getPublicHub } from "@/lib/content/store";

export const metadata = { title: "Natyashastra Hub" };
export const revalidate = 60;

export default async function HubScreen() {
  return <AppHub hub={summarize(await getPublicHub())} />;
}
