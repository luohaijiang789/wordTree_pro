import { Collections, PageHeading } from "@/components/content";
import { getCollections } from "@/lib/api";
export const dynamic = "force-dynamic";
export const metadata = { title: "词库探索" };
export default async function Library() {
  const { items } = await getCollections();
  return (
    <>
      <PageHeading eyebrow="EXPLORE · 词库探索" title="找到与你目标相连的词汇">
        从词族、话题和专业语境选择内容。原始词表查询与图解学习分开展示。
      </PageHeading>
      <Collections items={items} />
    </>
  );
}
