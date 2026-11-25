import { notFound } from "next/navigation";
import { getLesson } from "@/lib/api";
import { StudyView } from "@/components/learning/study-view";
export const dynamic = "force-dynamic";
export default async function Explore({
  params,
}: {
  params: Promise<{ collectionId: string; slug: string }>;
}) {
  const { collectionId, slug } = await params;
  const lesson = await getLesson(collectionId, slug);
  if (!lesson) notFound();
  return <StudyView lesson={lesson} />;
}
