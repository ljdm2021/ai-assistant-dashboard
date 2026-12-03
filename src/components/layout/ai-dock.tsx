import { Bot } from 'lucide-react';

/**
 * 桌面端右侧 AI 助理面板（≥1024px 三栏布局的第三栏）。
 * 阶段一仅做占位：固定容器 + 引导文案，阶段三接入流式对话后替换内容。
 */
export function AiDock() {
  return (
    <aside className="border-border bg-card sticky top-0 hidden h-dvh w-96 shrink-0 flex-col border-l xl:flex">
      <div className="border-border flex h-14 items-center gap-2 border-b px-4">
        <Bot className="text-primary size-5" aria-hidden />
        <h2 className="text-sm font-semibold">AI 助理</h2>
      </div>
      <div className="flex flex-1 items-center justify-center p-6">
        <p className="text-muted-foreground text-center text-sm">
          AI 对话面板将在阶段三接入：
          <br />
          流式响应 · Function Calling · 语境感知
        </p>
      </div>
    </aside>
  );
}
