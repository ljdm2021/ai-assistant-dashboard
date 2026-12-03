import { describe, expect, it, vi } from 'vitest';
import { ApiError, handleApiError, requireUserId } from './api-utils';
import { createTodoSchema } from './validators';

// auth 依赖 better-sqlite3 连接，单测里 mock 掉；db 仅 mock requireUserId 用到的
// select→from→where→limit 链（limit 返回值按用例控制）
const { limitMock } = vi.hoisted(() => ({ limitMock: vi.fn() }));

vi.mock('@/lib/auth', () => ({ auth: vi.fn() }));
vi.mock('@/db', () => ({
  db: {
    select: () => ({
      from: () => ({
        where: () => ({ limit: limitMock }),
      }),
    }),
  },
}));

const { auth } = await import('@/lib/auth');
const mockAuth = vi.mocked(auth);

describe('requireUserId', () => {
  it('已登录且用户存在时返回 session.user.id', async () => {
    mockAuth.mockResolvedValueOnce({
      user: { id: 'u-123' },
    } as never);
    limitMock.mockResolvedValueOnce([{ id: 'u-123' }]);
    await expect(requireUserId()).resolves.toBe('u-123');
  });

  it('未登录抛 401 ApiError（防水平越权的统一入口）', async () => {
    mockAuth.mockResolvedValueOnce(null as never);
    await expect(requireUserId()).rejects.toMatchObject({ code: 401 });
  });

  it('JWT 里的用户在库中不存在（如数据库重建后的旧会话）抛 401', async () => {
    mockAuth.mockResolvedValueOnce({
      user: { id: 'stale-id' },
    } as never);
    limitMock.mockResolvedValueOnce([]);
    await expect(requireUserId()).rejects.toMatchObject({ code: 401 });
  });
});

describe('handleApiError', () => {
  it('ApiError 映射到对应状态码与消息', async () => {
    const res = handleApiError(new ApiError(404, '会话不存在'));
    expect(res.status).toBe(404);
    await expect(res.json()).resolves.toEqual({ code: 404, message: '会话不存在' });
  });

  it('ZodError 映射为 400 + 首条校验消息', async () => {
    const result = createTodoSchema.safeParse({ title: '' });
    const res = handleApiError((result as { error: unknown }).error);
    expect(res.status).toBe(400);
    const body = (await res.json()) as { message: string };
    expect(body.message).toBe('标题不能为空');
  });

  it('未知错误返回 500 且不泄漏内部细节', async () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = handleApiError(new Error('数据库连接串 root:password@...'));
    expect(res.status).toBe(500);
    const body = (await res.json()) as { message: string };
    expect(body.message).toBe('服务器内部错误'); // 内部错误细节不进响应体
    expect(body.message).not.toContain('root:password');
    errSpy.mockRestore();
  });
});
