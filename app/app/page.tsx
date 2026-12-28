import AppHome from "@/components/app/AppHome";
import { summarize } from "@/lib/content/hub";
import { section } from "@/lib/content/pages";
import { getLive, getPublicHub } from "@/lib/content/store";

export const revalidate = 60;

export default async function HomeScreen() {
  const services = section((await getLive()).pages.landing, "services");
  return (
    <AppHome
      hub={summarize(await getPublicHub())}
      services={services.visible ? services.list("cards").filter((c) => c.unit && c.href).map((c) => ({ name: c.unit, text: c.desc, href: c.href })) : []}
    />
  );
}
