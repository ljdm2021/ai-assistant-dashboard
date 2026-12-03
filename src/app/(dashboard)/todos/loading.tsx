import { Skeleton } from '@/components/ui/empty-state';

/** /todos 路由级骨架屏：节流 3G 下首屏结构占位，避免 CLS */
export default function TodosLoading() {
  return (
    <div className="mx-auto max-w-3xl space-y-6 p-4 md:p-6">
      <Skeleton className="h-8 w-28" />
      <Skeleton className="h-11 w-full" />
      <div className="space-y-2" aria-busy="true" aria-label="加载中">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-14 w-full" />
        ))}
      </div>
    </div>
  );
}
