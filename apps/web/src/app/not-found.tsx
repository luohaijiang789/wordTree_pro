import Link from "next/link";
import { Button } from "@/components/ui/button";
export default function NotFound() {
  return (
    <div className="flex min-h-96 flex-col items-start justify-center gap-5">
      <p className="text-muted-foreground">404</p>
      <h1 className="text-3xl font-semibold">没有找到这个页面</h1>
      <p>可以返回词库，看看现有的学习方向。</p>
      <Button asChild>
        <Link href="/library">返回词库</Link>
      </Button>
    </div>
  );
}
