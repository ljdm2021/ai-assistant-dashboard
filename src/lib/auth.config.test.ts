import { describe, expect, it } from 'vitest';
import { authConfig } from './auth.config';

/**
 * jwt/session 回调是"数据库用户 id 进入会话"的管道，
 * 纯函数，直接以不同入参验证行为。
 * 注意：Auth.js v5 的回调入参是单个对象（auth.ts 里即以解构使用）。
 */

describe('authConfig callbacks', () => {
  it('jwt：登录瞬间（user 存在）把数据库 id 写进 token', () => {
    const token: Record<string, unknown> = { sub: 'jwt-sub' };
    authConfig.callbacks!.jwt!({ token, user: { id: 'db-u1' } } as never);
    expect(token.uid).toBe('db-u1');
  });

  it('jwt：后续请求（无 user）不改写 token', () => {
    const token: Record<string, unknown> = { sub: 'jwt-sub', uid: 'db-u1' };
    authConfig.callbacks!.jwt!({ token } as never);
    expect(token.uid).toBe('db-u1');
  });

  it('session：把 token.uid 暴露为 session.user.id', () => {
    const session = { user: {}, expires: '' };
    authConfig.callbacks!.session!({ session, token: { uid: 'db-u1' } } as never);
    expect((session.user as { id?: string }).id).toBe('db-u1');
  });

  it('session：token 无 uid 时不注入（未登录场景安全）', () => {
    const session = { user: {}, expires: '' };
    authConfig.callbacks!.session!({ session, token: {} } as never);
    expect((session.user as { id?: string }).id).toBeUndefined();
  });

  it('登录页指向 /login（自定义登录路由）', () => {
    expect(authConfig.pages?.signIn).toBe('/login');
  });
});
