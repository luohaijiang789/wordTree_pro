import { RotateCcw } from "lucide-react";
import { EmptySurface, PageHeading } from "@/components/content";
export const metadata = { title: "复习" };
export default function Review() {
  return (
    <>
      <PageHeading eyebrow="RECALL · 复习" title="给记忆一次重新想起的机会">
        主动回想，让词汇从眼熟走向会用。
      </PageHeading>
      <EmptySurface icon={RotateCcw} title="复习会从学习之后开始">
        课程发布并开始学习后，这里将承接后续复习。现在可以先了解三个学习方向。
      </EmptySurface>
    </>
  );
}
