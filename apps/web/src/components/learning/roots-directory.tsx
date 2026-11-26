import Link from "next/link";
import { redirect } from "next/navigation";
import { Search, ArrowLeft, ArrowRight } from "lucide-react";
import { getDirectory } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import {
  Empty,
  EmptyHeader,
  EmptyTitle,
  EmptyDescription,
} from "@/components/ui/empty";
import { LessonCards } from "./directory";

const collections = [
  ["", "全部"],
  ["ielts", "雅思"],
  ["toefl", "托福"],
  ["cs", "计算机英语"],
] as const;
function href(q: string, collection: string, page = 1) {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (collection) params.set("collection", collection);
  if (page > 1) params.set("page", String(page));
  return `/roots${params.size ? `?${params}` : ""}`;
}

export async function RootsDirectory({
  query,
}: {
  query: { q?: string; collection?: string; page?: string };
}) {
  const q = typeof query.q === "string" ? query.q.trim().slice(0, 80) : "";
  const collection = collections.some(([id]) => id === query.collection)
    ? query.collection || ""
    : "";
  const parsed = Number(query.page || 1);
  const page =
    Number.isInteger(parsed) && parsed > 0 && parsed <= 10000 ? parsed : 1;
  const result = await getDirectory({ q, collection, page });
  const pages = Math.max(1, Math.ceil(result.total / result.page_size));
  if (page > pages) redirect(href(q, collection, pages));
  return (
    <section className="roots-directory" aria-label="词根词缀目录">
      <header className="roots-directory-heading">
        <div>
          <h1>词根词缀学习</h1>
          <p>从一个核心出发，沿构词规则理解整棵树。</p>
        </div>
        <span>{result.total} 个主题</span>
      </header>
      <div className="roots-directory-tools">
        <form
          action="/roots"
          method="get"
          role="search"
          aria-label="搜索词根词缀"
        >
          {collection && (
            <input type="hidden" name="collection" value={collection} />
          )}
          <FieldGroup>
            <Field orientation="horizontal">
              <FieldLabel className="sr-only" htmlFor="root-query">
                搜索词根、单词或中文
              </FieldLabel>
              <Input
                id="root-query"
                type="search"
                name="q"
                maxLength={80}
                defaultValue={q}
                placeholder="搜索词根、单词或中文"
              />
              <Button type="submit">
                <Search data-icon="inline-start" />
                搜索
              </Button>
            </Field>
          </FieldGroup>
        </form>
        <nav aria-label="学习方向筛选">
          {collections.map(([id, label]) => (
            <Button
              key={id}
              variant={collection === id ? "secondary" : "ghost"}
              size="sm"
              asChild
            >
              <Link
                prefetch={false}
                href={href(q, id)}
                aria-current={collection === id ? "page" : undefined}
              >
                {label}
              </Link>
            </Button>
          ))}
        </nav>
      </div>
      {result.items.length ? (
        <LessonCards lessons={result.items} />
      ) : (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>没有找到匹配主题</EmptyTitle>
            <EmptyDescription>
              试试其他词根、单词或中文，或清除筛选。
            </EmptyDescription>
          </EmptyHeader>
          <Button variant="outline" asChild>
            <Link prefetch={false} href="/roots">
              查看全部主题
            </Link>
          </Button>
        </Empty>
      )}
      {(pages > 1 || page > 1) && (
        <nav className="roots-pagination" aria-label="目录分页">
          {page > 1 ? (
            <Button variant="outline" asChild>
              <Link prefetch={false} href={href(q, collection, page - 1)}>
                <ArrowLeft data-icon="inline-start" />
                上一页
              </Link>
            </Button>
          ) : (
            <Button variant="outline" disabled>
              上一页
            </Button>
          )}
          <span>
            第 {page} / {pages} 页
          </span>
          {page < pages ? (
            <Button variant="outline" asChild>
              <Link prefetch={false} href={href(q, collection, page + 1)}>
                下一页
                <ArrowRight data-icon="inline-end" />
              </Link>
            </Button>
          ) : (
            <Button variant="outline" disabled>
              下一页
            </Button>
          )}
        </nav>
      )}
    </section>
  );
}
