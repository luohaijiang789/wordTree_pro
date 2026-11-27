import { notFound, redirect } from "next/navigation";
import { getLesson } from "@/lib/api";
import { questionsFor, type PracticeMode } from "@/lib/practice";
import { PracticeWorkspace } from "@/components/practice/practice-workspace";
import { ConceptWorkspace } from "@/components/learning/concept-workspace";
import { PicturePractice } from "@/components/practice/picture-practice";
export const dynamic = "force-dynamic";
export const metadata = { title: "语境练习" };
export default async function Practice({
  params,
  searchParams,
}: {
  params: Promise<{ collectionId: string; slug: string }>;
  searchParams: Promise<{ mode?: string }>;
}) {
  const { collectionId, slug } = await params;
  if (
    !["ielts", "toefl", "cs"].includes(collectionId) ||
    !/^[a-z0-9-]{1,100}$/.test(slug)
  )
    notFound();
  const lesson = await getLesson(collectionId, slug);
  if (!lesson) notFound();
  const requested = (await searchParams).mode;
  const picture =
    lesson.category === "pictures" && (!requested || requested === "picture");
  const mode: PracticeMode =
    requested === "contrast" || requested === "expression"
      ? requested
      : "cloze";
  if (lesson.slug !== slug)
    redirect(
      `/practice/${collectionId}/${lesson.slug}?mode=${picture ? "picture" : mode}`,
    );
  if (
    lesson.category === "concepts" &&
    lesson.diagram.guide &&
    (!requested || requested === "concept")
  )
    return (
      <ConceptWorkspace
        key={lesson.id}
        lesson={lesson}
        initialView="practice"
      />
    );
  if (picture) return <PicturePractice key={lesson.id} lesson={lesson} />;
  return (
    <PracticeWorkspace
      key={`${lesson.id}:${mode}`}
      title={lesson.title}
      collection={lesson.collection_id}
      slug={lesson.slug}
      sessionKey={`${lesson.id}:${mode}:${mode === "contrast" ? "v2" : "v1"}`}
      mode={mode}
      questions={questionsFor(lesson, mode)}
    />
  );
}
