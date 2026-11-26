import Link from "next/link";
import { AlertCircle, ArrowLeft, ArrowRight, Search } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { getImportedEntries, type Collection } from "@/lib/api";

const sourceNames: Record<string, string> = {
  ecdict: "ECDICT 开源词典",
  "cs-glossary": "计算机术语种子表",
  "wordtree-cs-http": "WordTree 网络术语补充",
};

export async function ImportedEntries({
  collectionId,
  q,
  page,
}: {
  collectionId: Collection["id"];
  q: string;
  page: number;
}) {
  const path = `/library/${collectionId}`;
  if (q.length > 80)
    return (
      <Alert variant="destructive">
        <AlertCircle aria-hidden="true" />
        <AlertTitle>搜索文字过长</AlertTitle>
        <AlertDescription>
          最多输入 80 个字符。<Link href={path}>返回词表</Link>
        </AlertDescription>
      </Alert>
    );
  const data = await getImportedEntries(collectionId, q, page);
  const pages = Math.max(1, Math.ceil(data.total / data.page_size));
  const pageLink = (next: number) =>
    `${path}?${new URLSearchParams({ q, page: String(next) })}`;
  return (
    <section className="mt-8 flex flex-col gap-5" aria-label="原始词表">
      <Alert>
        <AlertCircle aria-hidden="true" />
        <AlertTitle>原始词表 · 尚未教学审核</AlertTitle>
        <AlertDescription>
          {data.notice} 搜索结果按词形展示，不区分上游释义中的全部义项。
        </AlertDescription>
      </Alert>
      <Card className="shadow-none">
        <CardHeader>
          <CardTitle>
            <h2>查找词汇</h2>
          </CardTitle>
          <CardDescription>
            可搜索英文词形或中文释义，每页最多展示 20 条。
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          <form action={path} method="get">
            <FieldGroup className="flex-row items-end gap-3">
              <Field>
                <FieldLabel htmlFor="word-query">单词或中文释义</FieldLabel>
                <Input
                  id="word-query"
                  name="q"
                  defaultValue={q}
                  maxLength={80}
                  placeholder="例如 port 或端点"
                />
              </Field>
              <Button type="submit">
                <Search data-icon="inline-start" aria-hidden="true" />
                搜索
              </Button>
            </FieldGroup>
          </form>
          <p className="text-sm text-muted-foreground" role="status">
            {q ? `“${q}”的结果` : "全部导入词形"}：共{" "}
            {data.total.toLocaleString("zh-CN")} 条
          </p>
          {data.items.length ? (
            <ul className="flex flex-col gap-5">
              {data.items.map((item, index) => (
                <li key={item.lexeme_id} className="min-w-0">
                  {index > 0 && <Separator className="mb-5" />}
                  <div className="flex flex-wrap items-baseline gap-3">
                    <h3 className="break-words text-lg font-semibold" lang="en">
                      {item.word}
                    </h3>
                    {item.phonetic && (
                      <span className="break-words text-sm text-muted-foreground">
                        /{item.phonetic}/
                      </span>
                    )}
                    <Badge variant="outline">未审核</Badge>
                  </div>
                  <p className="mt-2 whitespace-pre-line break-words">
                    {item.translation.replaceAll("\\n", "\n") ||
                      "上游未提供释义"}
                  </p>
                  <p className="mt-2 break-words text-sm text-muted-foreground">
                    来源：{sourceNames[item.source_id] || item.source_id} ·{" "}
                    {item.license === "LicenseRef-WordTree-Original"
                      ? "项目原创"
                      : item.license}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>
              <EmptyHeader>
                <EmptyTitle>
                  {data.total ? "这一页没有词条" : "没有找到匹配的词汇"}
                </EmptyTitle>
                <EmptyDescription>
                  试试其他拼写或中文关键词，也可以返回全部词表。
                </EmptyDescription>
              </EmptyHeader>
              <Button asChild variant="outline">
                <Link href={`${path}?q=`}>全部词表</Link>
              </Button>
            </Empty>
          )}
        </CardContent>
        <CardFooter className="flex-wrap justify-between gap-4">
          <span className="text-sm text-muted-foreground">
            第 {page} 页 · 共 {pages} 页
          </span>
          <nav aria-label="词表分页" className="flex gap-3">
            {page > 1 && (
              <Button asChild variant="outline">
                <Link href={pageLink(page - 1)}>
                  <ArrowLeft data-icon="inline-start" aria-hidden="true" />
                  上一页
                </Link>
              </Button>
            )}
            {page < pages && (
              <Button asChild variant="outline">
                <Link href={pageLink(page + 1)}>
                  下一页
                  <ArrowRight data-icon="inline-end" aria-hidden="true" />
                </Link>
              </Button>
            )}
          </nav>
        </CardFooter>
      </Card>
    </section>
  );
}
