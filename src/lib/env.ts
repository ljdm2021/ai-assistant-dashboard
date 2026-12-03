import { z } from 'zod';

/**
 * 服务端环境变量统一校验（系统边界）。
 * 在应用启动/构建时解析 process.env，缺失或非法立即报错，
 * 避免"部署少配一个变量"的事故拖到运行时才暴露。
 */
const DEV_FALLBACK_SECRET = 'dev-only-secret-change-me';

const serverEnvSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    /** 应用访问地址，用于 metadata / OG / OAuth 回调 */
    APP_URL: z.url().default('http://localhost:3000'),
    /** SQLite 数据库文件路径（better-sqlite3） */
    DATABASE_URL: z.string().min(1).default('./data/app.db'),
    /** Auth.js 会话签名密钥 */
    AUTH_SECRET: z.string().min(1).default(DEV_FALLBACK_SECRET),
    /** GitHub OAuth 凭据，未配置时隐藏 GitHub 登录入口 */
    AUTH_GITHUB_ID: z.string().min(1).optional(),
    AUTH_GITHUB_SECRET: z.string().min(1).optional(),
    /** OpenAI 兼容 API（DeepSeek/Qwen 等均可用），未配置时聊天页展示引导 */
    OPENAI_API_KEY: z.string().min(1).optional(),
    OPENAI_BASE_URL: z.url().default('https://api.openai.com/v1'),
    OPENAI_MODEL: z.string().min(1).default('gpt-4o-mini'),
  })
  /** 生产环境禁止使用开发默认密钥，防止会话伪造 */
  .superRefine((env, ctx) => {
    if (env.NODE_ENV === 'production' && env.AUTH_SECRET === DEV_FALLBACK_SECRET) {
      ctx.addIssue({
        code: 'custom',
        path: ['AUTH_SECRET'],
        message: '生产环境必须配置强随机 AUTH_SECRET',
      });
    }
  });

export const serverEnv = serverEnvSchema.parse(process.env);

/** 是否已配置 GitHub OAuth */
export const githubOAuthEnabled =
  Boolean(serverEnv.AUTH_GITHUB_ID) && Boolean(serverEnv.AUTH_GITHUB_SECRET);

export type ServerEnv = z.infer<typeof serverEnvSchema>;
