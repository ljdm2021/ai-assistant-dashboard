import { Calendar, ListTodo, MessageSquare } from 'lucide-react';

/**
 * 概览页占位：阶段四接入真实统计卡片与趋势图。
 * 卡片网格同时用于验收响应式（移动 1 列 / 平板 2 列 / 桌面 3 列）与深色模式。
 */
export default function OverviewPage() {
  const stats = [
    { title: '待办事项', value: '—', icon: ListTodo, note: '阶段二接入' },
    { title: '今日日程', value: '—', icon: Calendar, note: '阶段二接入' },
    { title: 'AI 交互', value: '—', icon: MessageSquare, note: '阶段三接入' },
  ];

  return (
    <div className="space-y-6 p-4 md:p-6">
      <header>
        <h1 className="text-2xl font-semibold">概览</h1>
        <p className="text-muted-foreground mt-1 text-sm">今日待办、日程与 AI 交互一览</p>
      </header>

      <section
        aria-label="统计卡片"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3"
      >
        {stats.map(({ title, value, icon: Icon, note }) => (
          <div key={title} className="border-border bg-card rounded-xl border p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-muted-foreground text-sm">{title}</h2>
              <Icon className="text-muted-foreground size-4" aria-hidden />
            </div>
            <p className="mt-2 text-3xl font-semibold">{value}</p>
            <p className="text-muted-foreground mt-1 text-xs">{note}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
