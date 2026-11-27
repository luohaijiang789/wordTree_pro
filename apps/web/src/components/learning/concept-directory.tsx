import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, GitCompareArrows, Route, Workflow } from "lucide-react";
import { academicDirectory } from "@/lib/academic-content";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import {
  Empty,
  EmptyHeader,
  EmptyTitle,
  EmptyDescription,
} from "@/components/ui/empty";

export async function ConceptDirectory({
  query,
}: {
  query: { q?: string; collection?: string; page?: string };
}) {
  const q = typeof query.q === "string" ? query.q.trim().slice(0, 80) : "";
  const collection = ["ielts", "toefl", "cs"].includes(query.collection || "")
    ? (query.collection! as "ielts" | "toefl" | "cs")
    : undefined;
  const requested = Number(query.page || 1);
  const page =
    Number.isInteger(requested) && requested > 0 && requested <= 10000
      ? requested
      : 1;
  const result = academicDirectory({
    q,
    collection,
    page,
  });
  const pages = Math.max(1, Math.ceil(result.total / result.page_size));
  function href(c: typeof collection, n = 1) {
    const params = new URLSearchParams({
      track: "academic",
      ...(q ? { q } : {}),
      ...(c ? { collection: c } : {}),
      ...(n > 1 ? { page: String(n) } : {}),
    });
    return `/concepts${params.size ? `?${params}` : ""}`;
  }
  if (page > pages) redirect(href(collection, pages));
  return (
    <section className="concept-directory">
      <header className="concept-directory-hero">
        <div>
          <p className="concept-eyebrow">UNDERSTAND · COMPARE · EXPLAIN</p>
          <h1>概念与流程</h1>
          <p>把一组词放进一个问题里。</p>
          <p>跟着案例看懂关系，换个情境判断，最后用英语解释出来。</p>
        </div>
        <div className="concept-learning-route">
          <span>
            01<small>读懂案例</small>
          </span>
          <ArrowRight aria-hidden />
          <span>
            02<small>分清概念</small>
          </span>
          <ArrowRight aria-hidden />
          <span>
            03<small>判断与表达</small>
          </span>
        </div>
      </header>
      <form
        action="/concepts"
        method="get"
        role="search"
        aria-label="搜索概念课程"
        className="concept-directory-tools"
      >
        <input type="hidden" name="track" value="academic" />
        <FieldGroup>
          <Field orientation="horizontal">
            <FieldLabel htmlFor="concept-query" className="sr-only">
              搜索主题、术语或中文
            </FieldLabel>
            <Input
              id="concept-query"
              type="search"
              name="q"
              maxLength={80}
              defaultValue={q}
              placeholder="搜索主题、术语或中文，例如缓存、径流"
            />
            {collection && (
              <input type="hidden" name="collection" value={collection} />
            )}
            <Button type="submit">搜索</Button>
            {q && (
              <Button variant="ghost" asChild>
                <Link
                  href={
                    collection
                      ? `/concepts?track=academic&collection=${collection}`
                      : "/concepts?track=academic"
                  }
                >
                  清除搜索
                </Link>
              </Button>
            )}
          </Field>
        </FieldGroup>
      </form>
      <div className="concept-directory-filter">
        <nav aria-label="按学习方向筛选">
          {[
            [undefined, "全部"],
            ["ielts", "雅思表达"],
            ["toefl", "托福学术"],
            ["cs", "计算机英语"],
          ].map(([id, label]) => (
            <Button
              key={label}
              variant={collection === id ? "default" : "outline"}
              size="sm"
              asChild
            >
              <Link
                href={href(id as typeof collection)}
                aria-current={collection === id ? "page" : undefined}
              >
                {label}
              </Link>
            </Button>
          ))}
        </nav>
        <p>
          <strong>{result.total}</strong> 个{q || collection ? "匹配" : "完整"}
          主题
        </p>
      </div>
      {result.items.length ? (
        <div className="concept-course-grid">
          {result.items.map((lesson) => {
            const kind = lesson.concept_kind;
            const Icon =
              kind === "comparison"
                ? GitCompareArrows
                : kind === "system"
                  ? Workflow
                  : Route;
            return (
              <Card key={lesson.id} className="concept-course-card">
                <div className="concept-course-cover" data-kind={kind}>
                  <Icon aria-hidden />
                  <Badge variant="secondary">
                    {kind === "comparison"
                      ? "比较与取舍"
                      : kind === "system"
                        ? "系统与分工"
                        : "过程与解释"}
                  </Badge>
                  <p lang="en">{lesson.focus}</p>
                  <div>
                    {lesson.preview_words.map((word) => (
                      <span key={word} lang="en">
                        {word}
                      </span>
                    ))}
                  </div>
                </div>
                <CardHeader>
                  <CardDescription>
                    {lesson.collection_id === "cs"
                      ? "计算机英语"
                      : lesson.collection_id === "toefl"
                        ? "托福学术话题"
                        : "雅思话题表达"}{" "}
                    · {lesson.word_count} 词
                    {lesson.concept_questions > 0 &&
                      ` · ${lesson.concept_questions} 道情境题`}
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
                      href={`/explore/${lesson.collection_id}/${lesson.slug}`}
                    >
                      进入案例
                      <ArrowRight data-icon="inline-end" />
                    </Link>
                  </Button>
                  {lesson.concept_questions > 0 && (
                    <Button variant="ghost" asChild>
                      <Link
                        prefetch={false}
                        href={`/practice/${lesson.collection_id}/${lesson.slug}?mode=concept`}
                      >
                        直接练习
                      </Link>
                    </Button>
                  )}
                </CardFooter>
              </Card>
            );
          })}
        </div>
      ) : (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>没有找到匹配主题</EmptyTitle>
            <EmptyDescription>
              试试其他术语，或清除搜索、切换学习方向。
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}
      {pages > 1 && (
        <nav className="picture-directory-pagination" aria-label="概念课程分页">
          {page > 1 && (
            <Button variant="outline" asChild>
              <Link href={href(collection, page - 1)}>上一页</Link>
            </Button>
          )}
          <span>
            第 {page} / {pages} 页
          </span>
          {page < pages && (
            <Button variant="outline" asChild>
              <Link href={href(collection, page + 1)}>下一页</Link>
            </Button>
          )}
        </nav>
      )}
    </section>
  );
}
