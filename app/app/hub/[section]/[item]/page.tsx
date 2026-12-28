import type { Metadata } from "next";
import { notFound } from "next/navigation";
import AppChapter from "@/components/app/AppChapter";
import AppQuiz from "@/components/app/AppQuiz";
import { summarize } from "@/lib/content/hub";
import { getPublicHub } from "@/lib/content/store";

export const revalidate = 60;

/** Built on first visit, then cached. */
export function generateStaticParams() {
  return [];
}

type Params = { params: Promise<{ section: string; item: string }> };

async function find(params: Params["params"]) {
  const { section, item } = await params;
  const { sections } = summarize(await getPublicHub());
  const at = sections.findIndex((s) => s.slug === section);
  const full = (await getPublicHub()).sections[at];
  if (!full) return null;
  return {
    section: sections[at],
    // For the chapter page's list of sections, without the descriptions it doesn't show.
    sections: sections.map((s) => ({ ...s, desc: "", chapters: s.chapters.map((c) => ({ ...c, desc: "" })) })),
    nextSection: sections.length > 1 ? sections[(at + 1) % sections.length] : undefined,
    chapter: full.chapters.find((c) => c.slug === item),
    quiz: full.quizzes.find((q) => q.slug === item),
  };
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const found = await find(params);
  return { title: (found?.chapter ?? found?.quiz)?.title ?? "Not found" };
}

export default async function ItemScreen({ params }: Params) {
  const found = await find(params);
  if (!found) notFound();
  const { section, sections, nextSection, chapter, quiz } = found;
  if (chapter) return <AppChapter key={chapter.id} section={section} chapter={chapter} sections={sections} nextSection={nextSection} />;
  if (quiz) return <AppQuiz key={quiz.id} section={section} quiz={quiz} nextSection={nextSection} />;
  notFound();
}
