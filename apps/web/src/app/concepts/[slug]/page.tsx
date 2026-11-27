import { notFound } from "next/navigation";
import { dailyPack } from "@/lib/daily-content";
import { DialogueWorkspace } from "@/components/learning/dialogue-workspace";
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return {
    title: dailyPack.courses.find((c) => c.id === slug)?.title || "场景未找到",
  };
}
export default async function DailyLesson({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const course = dailyPack.courses.find((c) => c.id === slug);
  if (!course) notFound();
  return (
    <DialogueWorkspace course={course} disclosure={dailyPack.disclosure} />
  );
}

export const dynamicParams = false;
export function generateStaticParams() {
  return dailyPack.courses.map((c) => ({ slug: c.id }));
}
