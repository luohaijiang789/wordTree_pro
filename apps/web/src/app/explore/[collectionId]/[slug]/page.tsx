import { notFound, redirect } from "next/navigation";
import { getLesson } from "@/lib/api";
import { StudyView } from "@/components/learning/study-view";
export const dynamic = "force-dynamic";
export default async function Explore({
  params,
  searchParams,
}: {
  params: Promise<{ collectionId: string; slug: string }>;
  searchParams: Promise<{ view?: string }>;
}) {
  const { collectionId, slug } = await params;
  const lesson = await getLesson(collectionId, slug);
  if (!lesson) notFound();
  if (lesson.slug !== slug)
    redirect(
      `/explore/${collectionId}/${lesson.slug}${(await searchParams).view === "map" ? "?view=map" : ""}`,
    );
  return (
    <StudyView lesson={lesson} mapOpen={(await searchParams).view === "map"} />
  );
}
