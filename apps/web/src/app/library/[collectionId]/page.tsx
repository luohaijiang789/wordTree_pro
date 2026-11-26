import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { CollectionIcon, PageHeading } from "@/components/content";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getCollections, getLessons } from "@/lib/api";
import { LessonCards } from "@/components/learning/directory";
import { collectionIds } from "@/lib/collections";
import { ImportedEntries } from "@/components/imported-entries";
import { RawCatalogDisclosure } from "@/components/raw-catalog-disclosure";
export const dynamic = "force-dynamic";
export default async function CollectionPage({
  params,
  searchParams,
}: {
  params: Promise<{ collectionId: string }>;
  searchParams: Promise<{ q?: string; page?: string; raw?: string }>;
}) {
  const { collectionId } = await params;
  if (!collectionIds.some((id) => id === collectionId)) notFound();
  const [{ items }, { items: allLessons }] = await Promise.all([
    getCollections(),
    getLessons(),
  ]);
  const item = items.find((item) => item.id === collectionId);
  if (!item) notFound();
  const lessons = allLessons.filter(
    (lesson) => lesson.collection_id === item.id,
  );
  const query = await searchParams;
  const rawOpen =
    query.raw === "1" || query.q !== undefined || query.page !== undefined;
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
      {lessons.length > 0 && <LessonCards lessons={lessons} />}
      <RawCatalogDisclosure loaded={rawOpen}>
        {rawOpen && (
          <ImportedEntries collectionId={item.id} q={q} page={page} />
        )}
      </RawCatalogDisclosure>
    </>
  );
}
