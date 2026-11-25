import Link from "next/link";
import { ArrowRight, GitBranch, Images, RotateCcw, Sprout } from "lucide-react";
import { PageHeading, Collections } from "@/components/content";
import { Button } from "@/components/ui/button";
import { getCollections } from "@/lib/api";
export const dynamic = "force-dynamic";
export const metadata = { title: "今日学习" };
export default async function Today() {
  const { items } = await getCollections();
  return (
    <>
      <PageHeading
        eyebrow="TODAY · 今日学习"
        title="每天一点，让词汇慢慢生根。"
      >
        从一组有联系的词开始，理解它们，再试着把它们想起来。
      </PageHeading>
      <div className="today-grid">
        <section className="start-panel">
          <span className="start-icon">
            <Sprout aria-hidden="true" />
          </span>
          <h2>你的学习，从这里开始</h2>
          <p>
            雅思、托福与计算机英语课程正在筹备。先了解适合你的方向，课程发布后再开始第一组学习。
          </p>
          <Button asChild>
            <Link href="/library">
              探索三个学习方向
              <ArrowRight data-icon="inline-end" aria-hidden="true" />
            </Link>
          </Button>
        </section>
        <section className="rhythm-panel" aria-label="学习方法">
          <h2>让记忆多一些联系</h2>
          {[
            {
              icon: GitBranch,
              title: "先建立联系",
              text: "词根、词族和主题，把零散的单词连起来。",
            },
            {
              icon: Images,
              title: "再理解语境",
              text: "用例句、图示和对照，理解具体含义。",
            },
            {
              icon: RotateCcw,
              title: "最后主动回想",
              text: "先试着想起来，再看答案和解释。",
            },
          ].map((item) => (
            <div className="rhythm-step" key={item.title}>
              <item.icon aria-hidden="true" />
              <div>
                <strong>{item.title}</strong>
                <p>{item.text}</p>
              </div>
            </div>
          ))}
        </section>
      </div>
      <div className="section-heading">
        <div>
          <h2>选择你的学习方向</h2>
          <p>三个方向，各有适合的语境和知识图示。</p>
        </div>
      </div>
      <Collections items={items} />
    </>
  );
}
