import { and, count, eq, gte } from 'drizzle-orm';
import { CheckCircle2, Flame, ListTodo, MessageSquare } from 'lucide-react';
import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { LazyTrendChart } from '@/components/dashboard/lazy-trend-chart';
import { WeatherCard, WeatherCardSkeleton } from '@/components/dashboard/weather-card';
import { db } from '@/db';
import { chats, messages, todos } from '@/db/schema';
import { getCurrentUser } from '@/lib/auth';
import { buildSevenDayTrend, currentWeekStart } from '@/lib/dashboard-stats';

/**
 * 概览页（阶段四完整仪表盘）。
 * 取数策略分层：
 * - 统计/趋势聚合：RSC 内 SQL 直出，数据随 HTML 到达，无客户端请求瀑布
 * - 图表：Recharts 经 dynamic(ssr:false) 懒加载，不占首屏 bundle
 * - 天气：Suspense 包裹的异步组件 + revalidate 缓存，失败降级不阻塞
 */
export default async function OverviewPage() {
  const session = await getCurrentUser();
  if (!session?.user) {
    redirect('/login');
  }
  const userId = session.user.id;

  const weekStart = currentWeekStart();
  const sevenDaysAgo = new Date(weekStart.getTime() - 3 * 7 * 24 * 60 * 60 * 1000);

  // 五个查询并行执行（复用同一 SQLite 连接，无连接池开销）
  const [totalRows, completedRows, weekCompletedRows, aiMessageRows, recentCompleted] =
    await Promise.all([
      db.select({ value: count() }).from(todos).where(eq(todos.userId, userId)),
      db
        .select({ value: count() })
        .from(todos)
        .where(and(eq(todos.userId, userId), eq(todos.completed, true))),
      db
        .select({ value: count() })
        .from(todos)
        .where(
          and(eq(todos.userId, userId), eq(todos.completed, true), gte(todos.updatedAt, weekStart)),
        ),
      // AI 交互次数 = 本用户所有会话的用户消息数（innerJoin 保证数据归属过滤）
      db
        .select({ value: count() })
        .from(messages)
        .innerJoin(chats, eq(messages.chatId, chats.id))
        .where(and(eq(chats.userId, userId), eq(messages.role, 'user'))),
      db
        .select({ updatedAt: todos.updatedAt })
        .from(todos)
        .where(
          and(
            eq(todos.userId, userId),
            eq(todos.completed, true),
            gte(todos.updatedAt, sevenDaysAgo),
          ),
        ),
    ]);

  const trend = buildSevenDayTrend(recentCompleted);

  const stats = [
    { title: '本周完成', value: weekCompletedRows[0]?.value ?? 0, icon: Flame, note: '本周一至今' },
    { title: '待办事项', value: totalRows[0]?.value ?? 0, icon: ListTodo, note: '全部待办' },
    {
      title: '累计完成',
      value: completedRows[0]?.value ?? 0,
      icon: CheckCircle2,
      note: '勾选完成的待办',
    },
    {
      title: 'AI 交互',
      value: aiMessageRows[0]?.value ?? 0,
      icon: MessageSquare,
      note: '累计发送消息',
    },
  ];

  return (
    <div className="space-y-6 p-4 md:p-6">
      <header>
        <h1 className="text-2xl font-semibold">概览</h1>
        <p className="text-muted-foreground mt-1 text-sm">待办进度、完成趋势与 AI 交互一览</p>
      </header>

      <section aria-label="统计卡片" className="grid grid-cols-2 gap-4 xl:grid-cols-4">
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

      <section aria-label="趋势与天气" className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="border-border bg-card rounded-xl border p-5 lg:col-span-2">
          <h2 className="text-muted-foreground text-sm">近 7 日完成趋势</h2>
          <div className="mt-3">
            <LazyTrendChart data={trend} />
          </div>
        </div>
        <Suspense fallback={<WeatherCardSkeleton />}>
          <WeatherCard />
        </Suspense>
      </section>
    </div>
  );
}
