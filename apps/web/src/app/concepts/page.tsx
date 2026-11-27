import Link from "next/link";
import { ConceptDirectory } from "@/components/learning/concept-directory";
import { DailyDirectory } from "@/components/learning/daily-directory";
export const dynamic = "force-dynamic";
export const metadata = { title: "日常场景对话" };
export default async function Concepts({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    category?: string;
    track?: string;
    collection?: string;
    page?: string;
  }>;
}) {
  const query = await searchParams;
  return query.track === "academic" ? (
    <>
      <p className="daily-academic-back">
        <Link href="/concepts">← 回到日常场景对话</Link> · 学术与技术
      </p>
      <ConceptDirectory query={query} />
    </>
  ) : (
    <DailyDirectory q={query.q} category={query.category} />
  );
}
