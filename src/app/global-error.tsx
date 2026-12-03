'use client';

/**
 * 根级路由 Error Boundary：任何路由段渲染/数据获取异常时的兜底 UI。
 */
export default function RootError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="zh-CN">
      <body className="bg-background flex min-h-dvh items-center justify-center p-6">
        <div className="border-border bg-card w-full max-w-md rounded-2xl border p-8 text-center">
          <h1 className="text-lg font-semibold">页面出错了</h1>
          <p className="text-muted-foreground mt-2 text-sm">
            {error.message || '发生了意外错误，请重试'}
            {error.digest && <span className="mt-1 block text-xs">错误标识：{error.digest}</span>}
          </p>
          <button
            type="button"
            onClick={reset}
            className="bg-primary text-primary-foreground mt-6 rounded-lg px-4 py-2 text-sm font-medium hover:opacity-90"
          >
            重试
          </button>
        </div>
      </body>
    </html>
  );
}
