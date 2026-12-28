import type { Metadata } from "next";
import { notFound } from "next/navigation";
import AppSection from "@/components/app/AppSection";
import { summarize } from "@/lib/content/hub";
import { getPublicHub } from "@/lib/content/store";

export const revalidate = 60;

/** Built on first visit, then cached. */
export function generateStaticParams() {
  return [];
}

type Params = { params: Promise<{ section: string }> };

const find = async (slug: string) => summarize(await getPublicHub()).sections.find((s) => s.slug === slug);

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  return { title: (await find((await params).section))?.title ?? "Not found" };
}

export default async function SectionScreen({ params }: Params) {
  const s = await find((await params).section);
  if (!s) notFound();
  return <AppSection section={s} />;
}
