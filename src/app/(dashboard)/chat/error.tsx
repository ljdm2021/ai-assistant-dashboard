'use client';

/**
 * AI 面板级 Error Boundary：聊天渲染崩溃只影响对话区，不拖垮整个 dashboard。
 */
export default function ChatError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
      <h2 className="font-medium">AI 对话面板出错了</h2>
      <p className="text-muted-foreground text-sm">聊天渲染发生异常，其他功能不受影响</p>
      <button
        type="button"
        onClick={reset}
        className="bg-primary text-primary-foreground rounded-lg px-4 py-2 text-sm font-medium hover:opacity-90"
      >
        重新加载对话
      </button>
    </div>
  );
}
