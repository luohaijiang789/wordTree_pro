import { Collections, PageHeading } from "@/components/content";
import { getCollections } from "@/lib/api";
export const dynamic = "force-dynamic";
export const metadata = { title: "词库探索" };
export default async function Library() {
  const { items } = await getCollections();
  return (
    <>
      <PageHeading eyebrow="EXPLORE · 词库探索" title="找到与你目标相连的词汇">
        课程将围绕词族、话题和真实语境组织，审核完成后逐步开放。
      </PageHeading>
      <Collections items={items} />
    </>
  );
}
