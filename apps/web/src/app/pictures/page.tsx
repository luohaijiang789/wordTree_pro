import { LearningDirectory } from "@/components/learning/directory";
export const dynamic = "force-dynamic";
export const metadata = { title: "看图学英语" };
export default async function Pictures({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string }>;
}) {
  return <LearningDirectory category="pictures" query={await searchParams} />;
}
