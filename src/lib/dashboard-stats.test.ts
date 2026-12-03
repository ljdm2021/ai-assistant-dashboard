import { describe, expect, it } from 'vitest';
import { buildSevenDayTrend, currentWeekStart } from './dashboard-stats';

describe('currentWeekStart', () => {
  it('返回本周一 00:00（周一起算）', () => {
    // 2026-11-25 是周三，本周一应为 11-23
    const wednesday = new Date(2026, 10, 25, 15, 30);
    const start = currentWeekStart(wednesday);
    expect(start.getFullYear()).toBe(2026);
    expect(start.getMonth()).toBe(10);
    expect(start.getDate()).toBe(23);
    expect(start.getHours()).toBe(0);
    expect(start.getMinutes()).toBe(0);
    expect(start.getDay()).toBe(1); // 周一
  });

  it('周一当天返回当天 00:00', () => {
    const monday = new Date(2026, 10, 30, 8, 0);
    const start = currentWeekStart(monday);
    expect(start.getDate()).toBe(30);
    expect(start.getHours()).toBe(0);
  });
});

describe('buildSevenDayTrend', () => {
  // 固定"今天"避免测试随时间漂移
  const now = new Date(2026, 10, 30, 12, 0);

  it('生成 7 个桶，标签为 M/D 格式且包含今天', () => {
    const trend = buildSevenDayTrend([], now);
    expect(trend).toHaveLength(7);
    expect(trend.map((d) => d.label)).toEqual([
      '11/24',
      '11/25',
      '11/26',
      '11/27',
      '11/28',
      '11/29',
      '11/30',
    ]);
    expect(trend.every((d) => d.count === 0)).toBe(true);
  });

  it('同一天多条记录聚合到同一桶', () => {
    const trend = buildSevenDayTrend(
      [{ updatedAt: new Date(2026, 10, 29, 8, 0) }, { updatedAt: new Date(2026, 10, 29, 22, 30) }],
      now,
    );
    expect(trend[5]).toEqual({ label: '11/29', count: 2 });
  });

  it('忽略 7 天范围之外的记录（分桶不外溢）', () => {
    const trend = buildSevenDayTrend(
      [
        { updatedAt: new Date(2026, 10, 10) }, // 太早
        { updatedAt: new Date(2026, 11, 1) }, // 未来
        { updatedAt: new Date(2026, 10, 30, 9, 0) }, // 今天
      ],
      now,
    );
    expect(trend[6]).toEqual({ label: '11/30', count: 1 });
    expect(trend.filter((d) => d.count > 0)).toHaveLength(1);
  });
});
