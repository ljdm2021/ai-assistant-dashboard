'use client';

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { TrendDatum } from '@/lib/dashboard-stats';

/**
 * 近 7 日待办完成趋势（柱状图）。
 * - 颜色直接引用主题 CSS 变量，深色模式自动适配，无需重复配色
 * - 该组件只经 LazyTrendChart 的 dynamic(ssr:false) 挂载，不出现在首屏 bundle
 */
export default function TrendChart({ data }: { data: TrendDatum[] }) {
  return (
    <div className="h-64 w-full" role="img" aria-label="近 7 日待办完成趋势柱状图">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={false}
            tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }}
          />
          <YAxis
            allowDecimals={false}
            tickLine={false}
            axisLine={false}
            width={32}
            tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }}
          />
          <Tooltip
            cursor={{ fill: 'var(--accent)' }}
            contentStyle={{
              background: 'var(--card)',
              border: '1px solid var(--border)',
              borderRadius: 12,
              color: 'var(--card-foreground)',
              fontSize: 12,
            }}
          />
          <Bar
            dataKey="count"
            name="完成数"
            fill="var(--primary)"
            radius={[6, 6, 0, 0]}
            maxBarSize={36}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
