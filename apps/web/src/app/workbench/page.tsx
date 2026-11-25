import Link from "next/link";
import {
  ArrowRight,
  Bookmark,
  GitBranch,
  Images,
  RotateCcw,
} from "lucide-react";
import { PageHeading } from "@/components/content";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from "@/components/ui/card";
export const metadata = { title: "工作台" };
export default function Workbench() {
  return (
    <>
      <PageHeading eyebrow="WORKSPACE · 工作台" title="把学习的线索，放在一起">
        这里将汇集学习记录、生词与个人偏好。当前可以浏览学习方向。
      </PageHeading>
      <div className="workbench-grid">
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-xl">你的学习空间</CardTitle>
            <CardDescription className="text-base">
              个人记录功能尚未开放。
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground">
              课程与账号功能准备完成后，会在这里呈现真实的学习记录。
            </p>
          </CardContent>
          <CardFooter>
            <Button asChild variant="outline">
              <Link href="/notebook">
                <Bookmark data-icon="inline-start" aria-hidden="true" />
                看看生词本
              </Link>
            </Button>
          </CardFooter>
        </Card>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="text-xl">我们怎样组织学习</CardTitle>
            <CardDescription className="text-base">
              理解、回想、再连接。
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="note-list">
              {[
                { icon: GitBranch, text: "词族和主题，形成可以理解的联系。" },
                { icon: Images, text: "图示与语境，让抽象的含义具体起来。" },
                { icon: RotateCcw, text: "主动回想和后续复习，检验记忆。" },
              ].map((item) => (
                <li key={item.text}>
                  <item.icon aria-hidden="true" />
                  {item.text}
                </li>
              ))}
            </ul>
          </CardContent>
          <CardFooter>
            <Button asChild variant="ghost">
              <Link href="/library">
                探索学习方向
                <ArrowRight data-icon="inline-end" aria-hidden="true" />
              </Link>
            </Button>
          </CardFooter>
        </Card>
      </div>
    </>
  );
}
