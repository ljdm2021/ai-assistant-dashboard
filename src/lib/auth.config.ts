import type { NextAuthConfig } from 'next-auth';

/**
 * Edge 兼容的基础配置：middleware 只能导入本文件，
 * 不能导入含 better-sqlite3 的 auth.ts（Node 原生模块无法在 Edge 运行）。
 */
export const authConfig = {
  pages: {
    signIn: '/login',
  },
  session: {
    strategy: 'jwt',
  },
  // 生产环境（NODE_ENV=production）不再默认信任 Host，必须显式声明：
  // 本应用部署在反向代理/Serverless 后，Auth.js 从 X-Forwarded-Host 等头构造回调 URL，
  // trustHost 允许这些受控部署环境；本地与 Vercel 也可用 AUTH_TRUST_HOST 环境变量等价开启
  trustHost: true,
  providers: [], // providers 由 auth.ts 注入
  callbacks: {
    // 登录瞬间把数据库用户 id 写入 token；之后每次解码都带着
    jwt({ token, user }) {
      if (user) {
        token.uid = user.id;
      }
      return token;
    },
    // 把 token 里的 id 暴露到 session.user.id，供服务端查询过滤
    session({ session, token }) {
      if (typeof token.uid === 'string') {
        session.user.id = token.uid;
      }
      return session;
    },
  },
} satisfies NextAuthConfig;
