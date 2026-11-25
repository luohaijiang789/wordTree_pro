import { Skeleton } from "@/components/ui/skeleton";
export default function Loading() {
  return (
    <div role="status" aria-label="正在加载" className="flex flex-col gap-6">
      <Skeleton className="h-8 w-36" />
      <Skeleton className="h-12 w-3/4" />
      <Skeleton className="h-80 w-full rounded-xl" />
      <span className="sr-only">正在加载页面，请稍候。</span>
    </div>
  );
}
