import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Code2,
  Globe2,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import type { Collection } from "@/lib/api";

export function PageHeading({
  eyebrow,
  title,
  children,
}: {
  eyebrow: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="page-heading">
      <div>
        <Badge variant="secondary">{eyebrow}</Badge>
        <h1>{title}</h1>
        <p>{children}</p>
      </div>
    </div>
  );
}
export function CollectionIcon({ id }: { id: Collection["id"] }) {
  const Icon = { ielts: Globe2, toefl: BookOpen, cs: Code2 }[id];
  return (
    <span className="collection-icon" data-kind={id}>
      <Icon aria-hidden="true" />
    </span>
  );
}
export function Collections({ items }: { items: Collection[] }) {
  return (
    <div className="collection-grid">
      {items.map((item) => (
        <Card key={item.id} className="shadow-none">
          <CardHeader>
            <CollectionIcon id={item.id} />
            <CardDescription className="english-title">
              {item.english_name}
            </CardDescription>
            <CardTitle className="text-xl">
              {item.name} · {item.subtitle}
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-1 flex-col gap-5">
            <p className="text-base text-muted-foreground">
              {item.description}
            </p>
            <div className="collection-themes">
              {item.themes.map((theme) => (
                <Badge key={theme} variant="secondary">
                  {theme}
                </Badge>
              ))}
            </div>
          </CardContent>
          <CardFooter className="justify-between gap-3">
            <span className="text-sm text-muted-foreground">
              {item.imported_lexemes.toLocaleString("zh-CN")} 条原始词形
            </span>
            <Button variant="ghost" asChild>
              <Link href={`/library/${item.id}`}>
                了解方向
                <ArrowRight data-icon="inline-end" aria-hidden="true" />
              </Link>
            </Button>
          </CardFooter>
        </Card>
      ))}
    </div>
  );
}
export function EmptySurface({
  icon: Icon,
  title,
  children,
}: {
  icon: LucideIcon;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="empty-surface">
      <Empty className="min-h-80">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <Icon aria-hidden="true" />
          </EmptyMedia>
          <EmptyTitle className="text-xl">{title}</EmptyTitle>
          <EmptyDescription className="text-base">{children}</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button asChild>
            <Link href="/library">
              浏览学习方向
              <ArrowRight data-icon="inline-end" aria-hidden="true" />
            </Link>
          </Button>
        </EmptyContent>
      </Empty>
    </div>
  );
}
