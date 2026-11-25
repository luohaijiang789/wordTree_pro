import { Bookmark } from "lucide-react";
import { EmptySurface, PageHeading } from "@/components/content";
export const metadata = { title: "生词本" };
export default function Notebook() {
  return (
    <>
      <PageHeading eyebrow="COLLECT · 生词本" title="留下那些值得再看一眼的词">
        把有疑问的、想表达的、值得比较的词汇聚在一起。
      </PageHeading>
      <EmptySurface icon={Bookmark} title="生词本正在准备中">
        收藏功能会随学习课程一起开放。你留下的词汇，将在这里形成自己的学习线索。
      </EmptySurface>
    </>
  );
}
