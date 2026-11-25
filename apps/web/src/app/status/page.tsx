import { PageHeading } from "@/components/content";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { getReadiness } from "@/lib/api";
export const dynamic = "force-dynamic";
export const metadata = { title: "服务状态" };
export default async function Status() {
  const state = await getReadiness();
  return (
    <>
      <PageHeading eyebrow="STATUS · 服务状态" title="当前服务状态">
        每次打开本页都会重新检查服务连接。
      </PageHeading>
      <Card className="max-w-3xl shadow-none">
        <CardHeader>
          <CardTitle className="text-xl">WordTree 基础服务</CardTitle>
          <CardDescription className="text-base">
            图解与词族内容已开放，学习无需账号；内容将持续核对和扩充。
          </CardDescription>
        </CardHeader>
        <CardContent>
          {[
            ["词库服务", state.status === "ok"],
            ["数据连接", state.database === "connected"],
            ["数据结构", state.migrations === "current"],
          ].map(([label, okay], index) => (
            <div key={String(label)}>
              {index > 0 && <Separator />}
              <div className="status-row">
                <span>{label}</span>
                <Badge variant={okay ? "secondary" : "destructive"}>
                  {okay ? "正常" : "暂时不可用"}
                </Badge>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </>
  );
}
