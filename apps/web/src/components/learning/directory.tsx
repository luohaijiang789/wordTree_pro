import Link from "next/link";
import { redirect } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import {
  ArrowRight,
  GitBranch,
  Image,
  Workflow,
  PencilLine,
  type LucideIcon,
} from "lucide-react";
import { getLessons, getDirectory, type LessonSummary } from "@/lib/api";
import { PageHeading } from "@/components/content";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from "@/components/ui/card";
import {
  Empty,
  EmptyHeader,
  EmptyTitle,
  EmptyDescription,
} from "@/components/ui/empty";
import { SceneArt } from "./artwork";
import { SceneIllustration } from "./scene-illustration";

export const sections = {
  pictures: {
    title: "看图学英语",
    eyebrow: "PICTURE VOCABULARY",
    description: "从日常生活到学术场景，在完整图片中定位和理解词汇。",
    icon: Image,
  },
  roots: {
    title: "词根词缀学习",
    eyebrow: "ROOTS & AFFIXES",
    description:
      "从一个词根或词缀展开一片词族，把构词、发音、词义和来历放在一起理解。",
    icon: GitBranch,
  },
  concepts: {
    title: "概念与流程",
    eyebrow: "MAPS & CONNECTIONS",
    description:
      "让过程有顺序，让概念有区别。用流程图、对照和情景联想看清词之间的关系。",
    icon: Workflow,
  },
};

export function LessonCards({ lessons }: { lessons: LessonSummary[] }) {
  return (
    <div className="lesson-grid">
      {lessons.map((lesson) => (
        <Card key={lesson.id} className="lesson-card">
          <div className="lesson-cover" data-kind={lesson.category}>
            {lesson.category === "pictures" ? (
              <div
                className="picture-cover-art"
                data-portrait={lesson.diagram_kind === "anatomy"}
                style={
                  lesson.image
                    ? {
                        aspectRatio: `${lesson.image.width} / ${lesson.image.height}`,
                      }
                    : undefined
                }
              >
                {lesson.image ? (
                  <SceneIllustration image={lesson.image} />
                ) : (
                  <SceneArt
                    kind={
                      lesson.diagram_kind === "anatomy"
                        ? "body"
                        : lesson.layout || "room"
                    }
                  />
                )}
              </div>
            ) : (
              <div className="map-cover">
                <span>{lesson.focus}</span>
                <div>
                  {(lesson.branch_labels?.length
                    ? lesson.branch_labels.slice(0, 3)
                    : lesson.preview_words
                  ).map((word) => (
                    <i key={word}>{word}</i>
                  ))}
                </div>
              </div>
            )}
            {lesson.image && (
              <Badge variant="secondary" className="absolute right-3 top-3">
                AI 插图
              </Badge>
            )}
          </div>
          <CardHeader>
            <CardDescription>
              {lesson.collection_id === "cs"
                ? "计算机英语"
                : lesson.collection_id === "toefl"
                  ? "托福话题"
                  : "雅思与日常表达"}{" "}
              · {lesson.word_count} 个关联词条
            </CardDescription>
            <CardTitle>
              <h2>{lesson.title}</h2>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p>{lesson.learning_goal}</p>
          </CardContent>
          <CardFooter>
            <Button asChild>
              <Link
                prefetch={false}
                href={`/explore/${lesson.collection_id}/${lesson.slug}${lesson.category === "roots" ? "?view=map" : ""}`}
              >
                开始理解
                <ArrowRight data-icon="inline-end" />
              </Link>
            </Button>
          </CardFooter>
        </Card>
      ))}
    </div>
  );
}

export async function LearningDirectory({
  category,
  query,
}: {
  category: keyof typeof sections;
  query?: { q?: string; page?: string };
}) {
  const q = typeof query?.q === "string" ? query.q.trim().slice(0, 80) : "";
  const requested = Number(query?.page || 1);
  const page =
    Number.isInteger(requested) && requested > 0 && requested <= 10000
      ? requested
      : 1;
  const result =
    category === "pictures"
      ? await getDirectory({ category: "pictures", q, page })
      : await getLessons();
  const { items } = result;
  const total =
    "total" in result && typeof result.total === "number"
      ? result.total
      : items.length;
  const pages = Math.max(1, Math.ceil(total / 12));
  const pageHref = (n: number) =>
    `/pictures?${new URLSearchParams({ ...(q ? { q } : {}), ...(n > 1 ? { page: String(n) } : {}) })}`;
  if (category === "pictures" && page > pages) redirect(pageHref(pages));
  const lessons = items.filter((item) => item.category === category);
  if (category === "pictures")
    lessons.sort((a, b) => Number(Boolean(b.image)) - Number(Boolean(a.image)));
  const section = sections[category];
  return (
    <>
      <PageHeading eyebrow={section.eyebrow} title={section.title}>
        {section.description}
      </PageHeading>
      <div className="directory-note">
        <Badge variant="secondary">{total} 个主题</Badge>
        <span>无需登录，选择一种方式直接开始。</span>
      </div>
      {category === "pictures" && (
        <form
          action="/pictures"
          method="get"
          className="picture-directory-tools"
          role="search"
          aria-label="搜索看图主题"
        >
          <FieldGroup>
            <Field orientation="horizontal">
              <FieldLabel className="sr-only" htmlFor="picture-query">
                搜索场景、物体或中文
              </FieldLabel>
              <Input
                id="picture-query"
                name="q"
                type="search"
                maxLength={80}
                defaultValue={q}
                placeholder="搜索场景、物体或中文，例如咖啡、烧杯"
              />
              <Button type="submit">搜索</Button>
              {q && (
                <Button variant="ghost" asChild>
                  <Link href="/pictures">清除</Link>
                </Button>
              )}
            </Field>
          </FieldGroup>
        </form>
      )}
      {category === "roots" && (
        <p className="root-directory-guide">
          每个核心一棵树：先看规则分支，再沿箭头理解词形和含义。独立词 able
          与后缀 -able 在同一棵 able 树中对照学习。
        </p>
      )}
      {lessons.length ? (
        <LessonCards lessons={lessons} />
      ) : (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>{q ? "没有找到匹配场景" : "内容正在核对"}</EmptyTitle>
            <EmptyDescription>
              这里将展示已完成项目来源核对的主题。
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}
      {category === "pictures" && pages > 1 && (
        <nav className="picture-directory-pagination" aria-label="看图目录分页">
          {page > 1 && (
            <Button variant="outline" asChild>
              <Link href={pageHref(page - 1)}>上一页</Link>
            </Button>
          )}
          <span>
            第 {page} / {pages} 页
          </span>
          {page < pages && (
            <Button variant="outline" asChild>
              <Link href={pageHref(page + 1)}>下一页</Link>
            </Button>
          )}
        </nav>
      )}
    </>
  );
}

export function MethodLinks() {
  return (
    <div className="method-grid">
      {Object.entries({
        ...sections,
        practice: {
          title: "语境应用",
          description: "在句子里回忆，分清相近词，再写出自己的表达。",
          icon: PencilLine,
        },
      }).map(([key, section]) => (
        <Link
          prefetch={false}
          href={`/${key}`}
          key={key}
          className="method-card"
        >
          <section.icon aria-hidden="true" />
          <strong>{section.title}</strong>
          <p>{section.description}</p>
          <span>
            进入学习 <ArrowRight aria-hidden="true" />
          </span>
        </Link>
      ))}
    </div>
  );
}
