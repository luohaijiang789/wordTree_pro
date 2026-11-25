import { notFound } from "next/navigation";
import Link from "next/link";
import { BookOpen, ArrowLeft } from "lucide-react";
import {
  CollectionIcon,
  PageHeading,
} from "@/components/content";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getCollections } from "@/lib/api";
import { collectionIds } from "@/lib/collections";
import { ImportedEntries } from "@/components/imported-entries";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
export const dynamic = "force-dynamic";
export default async function CollectionPage({
  params,
  searchParams,
}: {
  params: Promise<{ collectionId: string }>;
  searchParams: Promise<{ q?: string; page?: string }>;
}) {
  const { collectionId } = await params;
  if (!collectionIds.some((id) => id === collectionId)) notFound();
  const { items } = await getCollections();
  const item = items.find((item) => item.id === collectionId);
  if (!item) notFound();
  const query = await searchParams;
  const q = typeof query.q === "string" ? query.q.trim() : "";
  const rawPage = typeof query.page === "string" ? Number(query.page) : 1;
  const page =
    Number.isInteger(rawPage) && rawPage > 0 && rawPage <= 10000 ? rawPage : 1;
  return (
    <>
      <Button asChild variant="ghost" className="mb-5">
        <Link href="/library">
          <ArrowLeft data-icon="inline-start" aria-hidden="true" />
          全部学习方向
        </Link>
      </Button>
      <PageHeading
        eyebrow={item.english_name}
        title={`${item.name} · ${item.subtitle}`}
      >
        {item.description}
      </PageHeading>
      <div className="course-header">
        <CollectionIcon id={item.id} />
        <div className="collection-themes">
          {item.themes.map((theme) => (
            <Badge key={theme} variant="secondary">
              {theme}
            </Badge>
          ))}
        </div>
      </div>
      <Alert><BookOpen aria-hidden="true" /><AlertTitle>课程正在整理中</AlertTitle><AlertDescription>下方可查询已导入词表。正式词组、图示和练习经过内容审核后再开放。</AlertDescription></Alert>
      <ImportedEntries collectionId={item.id} q={q} page={page} />
    </>
  );
}
