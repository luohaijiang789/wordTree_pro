import Link from "next/link";
import {
  ArrowRight,
  GitBranch,
  Image,
  Workflow,
  PencilLine,
  type LucideIcon,
} from "lucide-react";
import { getLessons, type LessonSummary } from "@/lib/api";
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

export const sections = {
  pictures: {
    title: "看图学英语",
    eyebrow: "PICTURE VOCABULARY",
    description: "从身体部位到居家与出行场景，把单词放回看得见的位置。",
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
              >
                <SceneArt
                  kind={
                    lesson.diagram_kind === "anatomy"
                      ? "body"
                      : lesson.layout || "room"
                  }
                />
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
}: {
  category: keyof typeof sections;
}) {
  const { items } = await getLessons();
  const lessons = items.filter((item) => item.category === category);
  const section = sections[category];
  return (
    <>
      <PageHeading eyebrow={section.eyebrow} title={section.title}>
        {section.description}
      </PageHeading>
      <div className="directory-note">
        <Badge variant="secondary">{lessons.length} 个主题</Badge>
        <span>无需登录，选择一种方式直接开始。</span>
      </div>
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
            <EmptyTitle>内容正在核对</EmptyTitle>
            <EmptyDescription>
              这里将展示已完成项目来源核对的主题。
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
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
