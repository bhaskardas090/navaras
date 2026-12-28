import AppLearning from "@/components/app/AppLearning";
import { summarize } from "@/lib/content/hub";
import { getPublicHub } from "@/lib/content/store";

export const metadata = { title: "My learning" };
export const revalidate = 60;

export default async function LearningScreen() {
  return <AppLearning hub={summarize(await getPublicHub())} />;
}
