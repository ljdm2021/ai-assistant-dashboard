import { z } from 'zod';

/**
 * 服务端环境变量统一校验（系统边界）。
 * 在应用启动/构建时解析 process.env，缺失或非法立即报错，
 * 避免"部署少配一个变量"的事故拖到运行时才暴露。
 * 后续阶段按需扩充：DATABASE_URL / AUTH_SECRET / AUTH_GITHUB_ID / OPENAI_API_KEY ...
 */
const serverEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  /** 应用访问地址，用于 metadata / OG / OAuth 回调 */
  APP_URL: z.url().default('http://localhost:3000'),
});

export const serverEnv = serverEnvSchema.parse(process.env);

export type ServerEnv = z.infer<typeof serverEnvSchema>;
