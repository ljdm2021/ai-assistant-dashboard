import { beforeEach, describe, expect, it, vi } from 'vitest';
import { executeTool } from './tools';

/**
 * executeTool 的核心价值在"参数解析与错误归一化"：
 * - schema 校验失败 / 未知工具 → 返回 { ok:false } 而不是抛出（模型可自行解释）
 * - 成功路径依赖 drizzle 链式调用，用最小链式 mock 覆盖
 */

const { dbMock } = vi.hoisted(() => ({
  dbMock: {
    select: vi.fn(),
    insert: vi.fn(),
  },
}));

vi.mock('@/db', () => ({ db: dbMock }));

/** 构造支持 from/where/orderBy/limit 链式调用且可被 await 的最小 select mock */
function selectReturning(rows: unknown[]) {
  const chain = {
    from: () => chain,
    where: () => chain,
    orderBy: () => chain,
    limit: async () => rows,
    // thenable：drizzle 查询在任意链尾直接 await（有的带 limit，有的不带）
    then: (resolve: (rows: unknown[]) => unknown, reject?: (err: unknown) => unknown) =>
      Promise.resolve(rows).then(resolve, reject),
  };
  return chain;
}

beforeEach(() => {
  dbMock.select.mockReset();
  dbMock.insert.mockReset();
});

describe('executeTool', () => {
  it('create_todo 合法参数：插入并返回 ok', async () => {
    dbMock.insert.mockReturnValueOnce({
      values: () => ({ returning: async () => [{ id: 't1', title: '写周报' }] }),
    });

    const result = await executeTool(
      'create_todo',
      { title: '  写周报  ', priority: 'high' },
      'u1',
    );
    expect(result.ok).toBe(true);
    expect(result.data).toMatchObject({ id: 't1', title: '写周报' });
    expect(dbMock.insert).toHaveBeenCalledTimes(1);
  });

  it('create_todo 参数非法（标题为空）→ ok:false 且错误信息来自 zod', async () => {
    const result = await executeTool('create_todo', { title: '   ' }, 'u1');
    expect(result.ok).toBe(false);
    expect(result.error).toBe('标题不能为空');
    expect(dbMock.insert).not.toHaveBeenCalled();
  });

  it('create_todo 日期不可解析 → ok:false', async () => {
    const result = await executeTool('create_todo', { title: 'x', dueDate: 'next-monday' }, 'u1');
    expect(result.ok).toBe(false);
  });

  it('list_events 时间区间合法 → 返回行数据', async () => {
    const rows = [{ title: '面试', startAt: '2026-12-01', endAt: '2026-12-01' }];
    dbMock.select.mockReturnValueOnce(selectReturning(rows));

    const result = await executeTool(
      'list_events',
      { start: '2026-12-01T00:00:00Z', end: '2026-12-31T00:00:00Z' },
      'u1',
    );
    expect(result.ok).toBe(true);
    expect(result.data).toEqual(rows);
  });

  it('list_events 日期不可解析 → ok:false', async () => {
    const result = await executeTool('list_events', { start: 'tomorrow', end: 'never' }, 'u1');
    expect(result.ok).toBe(false);
    expect(dbMock.select).not.toHaveBeenCalled();
  });

  it('summarize_week 聚合完成/待办/日程三路查询', async () => {
    dbMock.select
      .mockReturnValueOnce(selectReturning([{ value: 3 }])) // 已完成
      .mockReturnValueOnce(selectReturning([{ value: 5 }])) // 未完成
      .mockReturnValueOnce(selectReturning([{ title: '周会', startAt: '2026-12-02' }])); // 未来日程

    const result = await executeTool('summarize_week', {}, 'u1');
    expect(result.ok).toBe(true);
    expect(dbMock.select).toHaveBeenCalledTimes(3);
    expect(result.data).toMatchObject({ completedTodos: 3, pendingTodos: 5 });
  });

  it('未知工具 → ok:false（不抛出，交由模型解释）', async () => {
    const result = await executeTool('delete_everything', {}, 'u1');
    expect(result.ok).toBe(false);
    expect(result.error).toContain('未知工具');
  });
});
