import AppAbout from "@/components/app/AppAbout";
import { section } from "@/lib/content/pages";
import { getLive } from "@/lib/content/store";

export const metadata = { title: "About us" };
export const revalidate = 60;

export default async function AboutScreen() {
  const { landing } = (await getLive()).pages;
  const services = section(landing, "services");
  return (
    <AppAbout
      tagline={section(landing, "footer").text("tagline")}
      services={services.visible ? Object.fromEntries(services.list("cards").map((c) => [c.href, c.desc])) : {}}
    />
  );
}
