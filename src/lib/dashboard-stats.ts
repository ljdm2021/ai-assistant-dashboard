import { startOfWeek } from 'date-fns';

/**
 * 仪表盘统计辅助（纯函数，便于复用与测试）。
 * 聚合口径：
 * - 「本周完成」= completed=true 且 updatedAt 在本周一 00:00 之后
 *   （todos 表没有独立的 completedAt 字段，updatedAt 是当前最接近的代理信号，
 *    严格口径需加列，见阶段四总结的遗留问题）
 * - 7 日趋势 = 近 7 天每天"完成动作发生次数"，按 updatedAt 的本地日期分桶
 */

/** 本周一 00:00（本地时区，周一起算符合中文语境习惯） */
export function currentWeekStart(now = new Date()): Date {
  return startOfWeek(now, { weekStartsOn: 1 });
}

export interface TrendDatum {
  /** 展示标签，如 "11/30" */
  label: string;
  count: number;
}

/**
 * 把「近 7 天完成的待办行」按本地日期分桶为趋势数据。
 * 输入只需要 updatedAt，方便直接复用 DB 查询结果。
 */
export function buildSevenDayTrend(
  rows: Array<{ updatedAt: Date }>,
  now = new Date(),
): TrendDatum[] {
  const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

  const counts = new Map<string, number>();
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(now);
    d.setDate(d.getDate() - (6 - i));
    counts.set(dayKey(d), 0);
    return { date: d, key: dayKey(d) };
  });

  for (const row of rows) {
    const key = dayKey(row.updatedAt);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  return days.map(({ date, key }) => ({
    label: `${date.getMonth() + 1}/${date.getDate()}`,
    count: counts.get(key) ?? 0,
  }));
}
