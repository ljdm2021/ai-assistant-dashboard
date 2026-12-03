import { CloudSun } from 'lucide-react';
import { Skeleton } from '@/components/ui/empty-state';

/**
 * 天气小组件（RSC + Next 数据缓存）：
 * - Open-Meteo 免费无需 key；默认城市常量硬编码（个人助理场景城市固定，引入设置项属过度设计）
 * - fetch 带 next.revalidate: 1800 → 30 分钟 ISR 式缓存，第三方调用量降低 99%+，
 *   也规避第三方限流；缓存命中时该组件几乎零耗时
 * - 任何失败（网络/限流/字段缺失）都降级为兜底文案，绝不阻塞概览页渲染
 *   ——第三方依赖只能"锦上添花"，不能成为页面的故障点
 */

// 默认城市：北京（可按需改为其它坐标）
const LAT = 39.9042;
const LON = 116.4074;
const CITY = '北京';

/** WMO weather interpretation codes → 中文 */
const WEATHER_TEXT: Record<number, string> = {
  0: '晴',
  1: '基本晴',
  2: '多云',
  3: '阴',
  45: '雾',
  48: '雾凇',
  51: '毛毛雨',
  53: '毛毛雨',
  55: '毛毛雨',
  56: '冻毛毛雨',
  57: '冻毛毛雨',
  61: '小雨',
  63: '中雨',
  65: '大雨',
  66: '冻雨',
  67: '冻雨',
  71: '小雪',
  73: '中雪',
  75: '大雪',
  77: '雪粒',
  80: '阵雨',
  81: '阵雨',
  82: '强阵雨',
  85: '阵雪',
  86: '阵雪',
  95: '雷阵雨',
  96: '雷阵雨伴冰雹',
  99: '雷阵雨伴冰雹',
};

interface OpenMeteoResponse {
  current?: {
    temperature_2m?: number;
    relative_humidity_2m?: number;
    weather_code?: number;
  };
}

async function getWeather(): Promise<{ text: string; temp: number } | null> {
  const url =
    `https://api.open-meteo.com/v1/forecast` +
    `?latitude=${LAT}&longitude=${LON}` +
    `&current=temperature_2m,relative_humidity_2m,weather_code&timezone=auto`;
  try {
    const res = await fetch(url, { next: { revalidate: 1800 } });
    if (!res.ok) return null;
    const data = (await res.json()) as OpenMeteoResponse;
    const current = data.current;
    if (typeof current?.temperature_2m !== 'number') return null;
    return {
      text: WEATHER_TEXT[current.weather_code ?? -1] ?? '未知',
      temp: Math.round(current.temperature_2m),
    };
  } catch {
    return null;
  }
}

export function WeatherCardSkeleton() {
  return (
    <div className="border-border bg-card rounded-xl border p-5">
      <Skeleton className="h-4 w-16" />
      <Skeleton className="mt-3 h-8 w-24" />
      <Skeleton className="mt-2 h-3 w-32" />
    </div>
  );
}

/** 异步服务端组件：由概览页 <Suspense> 包裹，慢/失败都不影响首屏统计卡片 */
export async function WeatherCard() {
  const weather = await getWeather();

  return (
    <div className="border-border bg-card flex flex-col justify-between rounded-xl border p-5">
      <div className="flex items-center justify-between">
        <h2 className="text-muted-foreground text-sm">今日天气</h2>
        <CloudSun className="text-muted-foreground size-4" aria-hidden />
      </div>
      {weather ? (
        <>
          <p className="mt-2 text-3xl font-semibold">{weather.temp}°C</p>
          <p className="text-muted-foreground mt-1 text-xs">
            {CITY} · {weather.text} · 缓存 30 分钟
          </p>
        </>
      ) : (
        <>
          <p className="text-muted-foreground mt-2 text-3xl font-semibold">—</p>
          <p className="text-muted-foreground mt-1 text-xs">天气服务暂不可用，稍后自动恢复</p>
        </>
      )}
    </div>
  );
}
