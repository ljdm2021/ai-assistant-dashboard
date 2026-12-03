import { Skeleton } from '@/components/ui/empty-state';

/** dashboard 通用路由级骨架屏（概览/设置等页面的 Suspense fallback） */
export default function DashboardLoading() {
  return (
    <div className="space-y-6 p-4 md:p-6" aria-busy="true" aria-label="加载中">
      <Skeleton className="h-8 w-28" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-32 w-full" />
        ))}
      </div>
    </div>
  );
}
