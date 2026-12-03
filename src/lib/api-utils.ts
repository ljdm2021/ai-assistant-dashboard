import { eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { auth } from '@/lib/auth';
import { db } from '@/db';
import { users } from '@/db/schema';

/**
 * API 统一错误响应格式：{ code, message }
 */

export class ApiError extends Error {
  constructor(
    public readonly code: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/** 获取当前登录用户 id；未登录或会话失效抛 401。所有数据查询必须以此为过滤条件，防止水平越权 */
export async function requireUserId(): Promise<string> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    throw new ApiError(401, '请先登录');
  }
  // 会话有效性兜底：JWT 里的 userId 可能因数据库重建而失效，
  // 不校验会把问题延迟到 INSERT 的外键报错（晦涩的 500），这里直接给明确的 401。
  // 按主键查单行，SQLite 下开销可忽略
  const [user] = await db.select({ id: users.id }).from(users).where(eq(users.id, userId)).limit(1);
  if (!user) {
    throw new ApiError(401, '登录状态已失效，请重新登录');
  }
  return userId;
}

export function jsonError(code: number, message: string) {
  return NextResponse.json({ code, message }, { status: code });
}

/**
 * 统一错误处理包装：
 * - ApiError → 对应状态码
 * - zod 校验失败 → 400 + 首条错误信息
 * - 其余 → 500，不泄漏内部错误细节
 */
export function handleApiError(err: unknown) {
  if (err instanceof ApiError) {
    return jsonError(err.code, err.message);
  }
  if (err instanceof z.ZodError) {
    const first = err.issues[0];
    return jsonError(400, first?.message ?? '参数校验失败');
  }
  console.error('[api] unhandled error:', err);
  return jsonError(500, '服务器内部错误');
}
