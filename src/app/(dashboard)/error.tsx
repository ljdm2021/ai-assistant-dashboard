'use client';

/**
 * 路由级 Error Boundary（所有 dashboard 路由的渲染异常兜底，保留外壳布局）。
 */
export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-4 px-6 py-24 text-center">
      <div className="space-y-1">
        <h1 className="text-xl font-semibold">页面出错了</h1>
        <p className="text-muted-foreground max-w-sm text-sm">
          {error.message || '发生了意外错误'}
          {error.digest && <span className="mt-1 block text-xs">错误标识：{error.digest}</span>}
        </p>
      </div>
      <button
        type="button"
        onClick={reset}
        className="bg-primary text-primary-foreground rounded-lg px-4 py-2 text-sm font-medium hover:opacity-90"
      >
        重试
      </button>
    </div>
  );
}
