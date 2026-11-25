import { notFound } from "next/navigation";
import Link from "next/link";
import { BookOpen, ArrowLeft } from "lucide-react";
import {
  CollectionIcon,
  EmptySurface,
  PageHeading,
} from "@/components/content";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getCollections } from "@/lib/api";
import { collectionIds } from "@/lib/collections";
export const dynamic = "force-dynamic";
export default async function CollectionPage({
  params,
}: {
  params: Promise<{ collectionId: string }>;
}) {
  const { collectionId } = await params;
  if (!collectionIds.some(id => id === collectionId)) notFound();
  const { items } = await getCollections();
  const item = items.find((item) => item.id === collectionId);
  if (!item) notFound();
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
      <EmptySurface icon={BookOpen} title="课程正在整理中">
        内容经过整理与审核后，会在这里展示可学习的词组、图示和练习。
      </EmptySurface>
    </>
  );
}
