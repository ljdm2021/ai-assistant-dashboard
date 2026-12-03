import { randomUUID } from 'node:crypto';
import GitHub from 'next-auth/providers/github';
import Credentials from 'next-auth/providers/credentials';
import NextAuth from 'next-auth';
import { eq } from 'drizzle-orm';
import { cache } from 'react';
import type { NextAuthConfig } from 'next-auth';
import { db } from '@/db';
import { users } from '@/db/schema';
import { githubOAuthEnabled, serverEnv } from '@/lib/env';
import { authConfig } from './auth.config';

/** 开发环境专用登录账号邮箱 */
export const DEV_USER_EMAIL = 'dev@local.test';

/**
 * 请求级去重的会话读取（阶段五 5.3）：
 * React cache() 的作用域是"单次服务端渲染请求"——同一请求里
 * layout/page/多个并行 RSC 组件各自调 getCurrentUser() 只会真正解码一次 JWT，
 * 请求结束即失效，不会跨用户泄漏（区别于模块级 memo）。
 */
export const getCurrentUser = cache(async () => auth());

/**
 * 按邮箱查询或创建用户（OAuth 登录资料 upsert）。
 * 未采用 @auth/drizzle-adapter 的原因：dev credentials 登录与 adapter
 * 混用时行为易踩坑，手动 upsert 仅 ~15 行且逻辑完全透明（取舍详见 README）。
 */
async function ensureUser(input: { email: string; name?: string | null; image?: string | null }) {
  const [existing] = await db.select().from(users).where(eq(users.email, input.email)).limit(1);
  if (existing) return existing;

  const [created] = await db
    .insert(users)
    .values({
      id: randomUUID(),
      email: input.email,
      name: input.name ?? null,
      image: input.image ?? null,
    })
    .onConflictDoNothing({ target: users.email })
    .returning();

  if (created) return created;

  // 并发登录竞态兜底：唯一键冲突后再查一次
  const [fallback] = await db.select().from(users).where(eq(users.email, input.email)).limit(1);
  return fallback;
}

const providers: NextAuthConfig['providers'] = [];

if (githubOAuthEnabled) {
  providers.push(
    GitHub({
      clientId: serverEnv.AUTH_GITHUB_ID,
      clientSecret: serverEnv.AUTH_GITHUB_SECRET,
    }),
  );
}

// 开发登录：无 GitHub 凭据时本地一键登录 dev 用户，保证他人 clone 后 5 分钟可跑通。
// ALLOW_DEV_LOGIN=1 允许 E2E/预览环境在 production 构建下显式启用（生产默认关闭）
if (process.env.NODE_ENV !== 'production' || process.env.ALLOW_DEV_LOGIN === '1') {
  providers.push(
    Credentials({
      id: 'dev',
      name: '开发登录',
      credentials: {},
      authorize: async () => {
        const user = await ensureUser({
          email: DEV_USER_EMAIL,
          name: '开发用户',
        });
        return user ? { id: user.id, email: user.email, name: user.name } : null;
      },
    }),
  );
}

export const nextAuth = NextAuth({
  ...authConfig,
  providers,
  callbacks: {
    ...authConfig.callbacks,
    async signIn({ user, profile }) {
      // GitHub 登录：资料 upsert 并把数据库 id 回填给 jwt callback
      if (profile) {
        const gh = profile as {
          email?: string | null;
          login?: string;
          name?: string | null;
          avatar_url?: string | null;
        };
        const email = gh.email ?? (gh.login ? `${gh.login}@users.noreply.github.com` : null);
        if (!email) return false;
        const dbUser = await ensureUser({
          email,
          name: gh.name ?? user.name,
          image: gh.avatar_url ?? user.image,
        });
        if (!dbUser) return false;
        user.id = dbUser.id;
      }
      // dev credentials：authorize 已返回带数据库 id 的用户
      return true;
    },
  },
});

export const { handlers, auth, signIn, signOut } = nextAuth;
