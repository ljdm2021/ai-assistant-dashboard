import { describe, expect, it, vi } from 'vitest';
import { ApiError, handleApiError, requireUserId } from './api-utils';
import { createTodoSchema } from './validators';

// auth 依赖 better-sqlite3 连接，单测里 mock 掉
vi.mock('@/lib/auth', () => ({ auth: vi.fn() }));

const { auth } = await import('@/lib/auth');
const mockAuth = vi.mocked(auth);

describe('requireUserId', () => {
  it('已登录时返回 session.user.id', async () => {
    mockAuth.mockResolvedValueOnce({
      user: { id: 'u-123' },
    } as never);
    await expect(requireUserId()).resolves.toBe('u-123');
  });

  it('未登录抛 401 ApiError（防水平越权的统一入口）', async () => {
    mockAuth.mockResolvedValueOnce(null as never);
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
