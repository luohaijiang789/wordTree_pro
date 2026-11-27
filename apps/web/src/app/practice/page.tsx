import Link from "next/link";
import { getLessons } from "@/lib/api";
import { practiceModes, hasContrast } from "@/lib/practice";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from "@/components/ui/card";
import { PracticeHistory } from "@/components/practice/practice-history";
export const dynamic = "force-dynamic";
export const metadata = { title: "语境应用" };
export default async function PracticeDirectory() {
  const { items } = await getLessons();
  return (
    <section className="practice-directory">
      <header className="practice-heading">
        <p>CONTEXT & USE</p>
        <h1>让理解，变成自己的表达。</h1>
        <p>选一个学过的主题：填出词、分清用法，再写一句自己的英语。</p>
      </header>
      <div className="daily-academic-back"><Link href="/concepts">日常场景角色练习 → 点餐、问路、预约、电话等 12 个场景</Link></div>
      <div className="practice-methods">
        {Object.entries(practiceModes).map(([id, mode]) => (
          <div key={id}>
            <strong>{mode.title}</strong>
            <p>{mode.description}</p>
          </div>
        ))}
      </div>
      <PracticeHistory />
      <div className="practice-course-grid">
        {items.map((lesson) => (
          <Card key={lesson.id}>
            <CardHeader>
              <CardDescription>
                {
                  {
                    pictures: "看图学英语",
                    roots: "词根词缀",
                    concepts: "概念与流程",
                  }[lesson.category]
                }{" "}
                · {lesson.word_count} 词
              </CardDescription>
              <CardTitle>
                <h2>{lesson.title}</h2>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p>{lesson.preview_words.join(" · ")}</p>
            </CardContent>
            <CardFooter className="flex-wrap gap-2">
              {lesson.category === "concepts" && (
                <Button size="sm" asChild>
                  <Link
                    prefetch={false}
                    href={`/practice/${lesson.collection_id}/${lesson.slug}?mode=concept`}
                  >
                    概念情境判断
                  </Link>
                </Button>
              )}
              {lesson.category === "pictures" && (
                <Button size="sm" asChild>
                  <Link
                    prefetch={false}
                    href={`/practice/${lesson.collection_id}/${lesson.slug}?mode=picture`}
                  >
                    看图配对
                  </Link>
                </Button>
              )}
              {Object.entries(practiceModes)
                .filter(([id]) => id !== "contrast" || hasContrast(lesson))
                .map(([id, mode]) => (
                  <Button
                    key={id}
                    variant={
                      id === "cloze" && lesson.category === "roots"
                        ? "default"
                        : "outline"
                    }
                    size="sm"
                    asChild
                  >
                    <Link
                      prefetch={false}
                      href={`/practice/${lesson.collection_id}/${lesson.slug}?mode=${id}`}
                    >
                      {mode.title}
                    </Link>
                  </Button>
                ))}
            </CardFooter>
          </Card>
        ))}
      </div>
    </section>
  );
}
