import { and, count, eq } from 'drizzle-orm';
import { CheckCircle2, ListTodo, MessageSquare } from 'lucide-react';
import { redirect } from 'next/navigation';
import { db } from '@/db';
import { todos } from '@/db/schema';
import { auth } from '@/lib/auth';

/**
 * 概览页：RSC 直出聚合统计（阶段四替换为完整仪表盘）。
 * 聚合查询在服务端完成，随 HTML 一起到达，无客户端请求瀑布。
 */
export default async function OverviewPage() {
  const session = await auth();
  if (!session?.user) {
    redirect('/login');
  }
  const userId = session.user.id;

  // 统计并行执行（数据库连接复用同一池）
  const [totalRows, completedRows] = await Promise.all([
    db.select({ value: count() }).from(todos).where(eq(todos.userId, userId)),
    db
      .select({ value: count() })
      .from(todos)
      .where(and(eq(todos.userId, userId), eq(todos.completed, true))),
  ]);

  const stats = [
    { title: '待办事项', value: totalRows[0]?.value ?? 0, icon: ListTodo, note: '全部待办' },
    {
      title: '已完成',
      value: completedRows[0]?.value ?? 0,
      icon: CheckCircle2,
      note: '勾选完成的待办',
    },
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
