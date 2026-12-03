import { describe, expect, it } from 'vitest';
import {
  createEventSchema,
  createTodoSchema,
  updateEventSchema,
  updateTodoSchema,
} from './validators';

describe('createTodoSchema', () => {
  it('合法输入：trim + 优先级默认值 + 日期 coerce', () => {
    const parsed = createTodoSchema.parse({
      title: '  完成简历  ',
      dueDate: '2026-12-01T00:00:00.000Z',
    });
    expect(parsed.title).toBe('完成简历');
    expect(parsed.priority).toBe('medium'); // 未传时默认 medium
    expect(parsed.dueDate).toBeInstanceOf(Date);
    expect(parsed.description).toBeUndefined();
  });

  it('空白标题被拒绝', () => {
    expect(createTodoSchema.safeParse({ title: '   ' }).success).toBe(false);
  });

  it('非法优先级被拒绝', () => {
    expect(createTodoSchema.safeParse({ title: 'x', priority: 'urgent' }).success).toBe(false);
  });

  it('超长标题被拒绝', () => {
    expect(createTodoSchema.safeParse({ title: 'a'.repeat(201) }).success).toBe(false);
  });

  it('dueDate 允许 null', () => {
    expect(createTodoSchema.safeParse({ title: 'x', dueDate: null }).success).toBe(true);
  });

  it('不可解析的日期字符串被拒绝', () => {
    expect(createTodoSchema.safeParse({ title: 'x', dueDate: 'next-friday' }).success).toBe(false);
  });
});

describe('updateTodoSchema', () => {
  it('空对象被 refine 拒绝（至少提供一个字段）', () => {
    expect(updateTodoSchema.safeParse({}).success).toBe(false);
  });

  it('单个布尔字段即可通过', () => {
    expect(updateTodoSchema.safeParse({ completed: true }).success).toBe(true);
  });
});

describe('createEventSchema', () => {
  const base = { title: '面试', startAt: '2026-12-01T10:00:00Z' };

  it('endAt 晚于 startAt 时通过', () => {
    expect(createEventSchema.safeParse({ ...base, endAt: '2026-12-01T11:00:00Z' }).success).toBe(
      true,
    );
  });

  it('endAt 早于 startAt 被拒绝且错误定位在 endAt', () => {
    const result = createEventSchema.safeParse({ ...base, endAt: '2026-12-01T09:00:00Z' });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.path).toEqual(['endAt']);
    }
  });

  it('todoId 合法 UUID 与 null 均通过，非 UUID 被拒绝', () => {
    const uuid = 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d';
    expect(
      createEventSchema.safeParse({ ...base, endAt: '2026-12-01T11:00:00Z', todoId: uuid }).success,
    ).toBe(true);
    expect(
      createEventSchema.safeParse({ ...base, endAt: '2026-12-01T11:00:00Z', todoId: null }).success,
    ).toBe(true);
    expect(
      createEventSchema.safeParse({ ...base, endAt: '2026-12-01T11:00:00Z', todoId: 'not-a-uuid' })
        .success,
    ).toBe(false);
  });
});

describe('updateEventSchema', () => {
  it('允许只更新标题', () => {
    expect(updateEventSchema.safeParse({ title: '改期后的面试' }).success).toBe(true);
  });

  it('同时提供 start/end 且顺序错误时被拒绝', () => {
    expect(
      updateEventSchema.safeParse({
        startAt: '2026-12-01T10:00:00Z',
        endAt: '2026-12-01T09:00:00Z',
      }).success,
    ).toBe(false);
  });

  it('只提供其中一个时间时不做顺序校验', () => {
    expect(updateEventSchema.safeParse({ startAt: '2026-12-01T10:00:00Z' }).success).toBe(true);
  });

  it('todoId: null（取消关联）合法，非法 UUID 被拒绝', () => {
    expect(updateEventSchema.safeParse({ todoId: null }).success).toBe(true);
    expect(updateEventSchema.safeParse({ todoId: 'nope' }).success).toBe(false);
  });
});
