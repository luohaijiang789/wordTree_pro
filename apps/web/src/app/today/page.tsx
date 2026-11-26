import Link from "next/link";
import { ArrowRight, Sparkles } from "lucide-react";
import { PageHeading, Collections } from "@/components/content";
import { MethodLinks, LessonCards } from "@/components/learning/directory";
import { SceneArt } from "@/components/learning/artwork";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { getCollections, getLessons } from "@/lib/api";
export const dynamic = "force-dynamic";
export const metadata = { title: "学习首页" };
export default async function Today() {
  const [{ items }, { items: lessons }] = await Promise.all([
    getCollections(),
    getLessons(),
  ]);
  const featured = [
    "airport-map",
    "act-family",
    "kitchen-map",
    "http-messages",
  ].flatMap((slug) => lessons.filter((l) => l.slug === slug));
  return (
    <>
      <PageHeading
        eyebrow="LEARN THROUGH CONNECTIONS"
        title="每天一点，让词汇慢慢生根。"
      >
        一幅图看见含义，一个词根展开词族，再用一次回想把线索连起来。无需登录，直接开始。
      </PageHeading>
      <section className="content-hero">
        <div>
          <Badge variant="secondary">
            <Sparkles data-icon="inline-start" />
            看图 · 构词 · 语境
          </Badge>
          <h2>
            让单词有位置，
            <br />
            让记忆有联系。
          </h2>
          <p>
            在房间里找物品，沿词缀展开一片词汇，再走进过程与情景。每个词条都可以查看解释、例句和来源。
          </p>
          <div className="flex flex-wrap gap-3">
            <Button asChild>
              <Link href="/pictures">
                从一幅图开始
                <ArrowRight data-icon="inline-end" />
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/roots">展开一个词根</Link>
            </Button>
          </div>
          <span>{lessons.length} 个来源核对主题 · 先理解，再回想</span>
        </div>
        <div className="hero-scene" aria-hidden="true">
          <SceneArt kind="room" />
          <span className="hero-word hero-word-one">
            window <small>窗户</small>
          </span>
          <span className="hero-word hero-word-two">
            sofa <small>沙发</small>
          </span>
          <span className="hero-word hero-word-three">
            table <small>桌子</small>
          </span>
        </div>
      </section>
      <MethodLinks />
      <div className="section-heading">
        <div>
          <h2>今天，从一个联系开始</h2>
          <p>图解、词族与流程，各选一个角度理解。</p>
        </div>
      </div>
      <LessonCards lessons={featured} />
      <div className="section-heading">
        <div>
          <h2>按学习方向探索</h2>
          <p>雅思与日常话题、托福学术概念、计算机专业语境。</p>
        </div>
      </div>
      <Collections items={items} />
    </>
  );
}
