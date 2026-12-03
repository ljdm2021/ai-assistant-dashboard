import { Skeleton } from '@/components/ui/empty-state';

/** /calendar 路由级骨架屏 */
export default function CalendarLoading() {
  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 md:p-6">
      <Skeleton className="h-8 w-28" />
      <Skeleton className="h-11 w-full" />
      <div className="grid grid-cols-1 gap-3 md:grid-cols-7" aria-busy="true" aria-label="加载中">
        {Array.from({ length: 7 }, (_, i) => (
          <Skeleton key={i} className="h-40 w-full" />
        ))}
      </div>
    </div>
  );
}
