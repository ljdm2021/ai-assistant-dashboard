'use client';

import dynamic from 'next/dynamic';
import { Skeleton } from '@/components/ui/empty-state';
import type { TrendDatum } from '@/lib/dashboard-stats';

/**
 * 趋势图懒加载壳：
 * - Next 15 禁止在 Server Components 里使用 dynamic(..., { ssr: false })，
 *   因此必须有这个 'use client' 壳承担懒加载职责
 * - Recharts 体积数百 KB 且无 SEO/首屏需求，ssr:false 让它完全离开首屏 bundle，
 *   加载期间渲染固定尺寸骨架（防 CLS）
 */
const TrendChart = dynamic(() => import('./trend-chart'), {
  ssr: false,
  loading: () => <Skeleton className="h-64 w-full" />,
});

export function LazyTrendChart({ data }: { data: TrendDatum[] }) {
  return <TrendChart data={data} />;
}
