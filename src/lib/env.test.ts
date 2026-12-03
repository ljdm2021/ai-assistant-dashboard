import { afterEach, describe, expect, it, vi } from 'vitest';

/**
 * serverEnv 是"系统边界守门员"：模块加载即解析 process.env，
 * 配置错误在启动时立刻爆炸而不是拖到运行时。
 * 测试通过 vi.resetModules + vi.stubEnv 模拟不同部署配置下的导入行为。
 */

afterEach(() => {
  vi.resetModules();
  vi.unstubAllEnvs();
});

async function importEnv() {
  return import('./env');
}

describe('serverEnv', () => {
  it('开发环境缺省值可用（他人 clone 后零配置可跑）', async () => {
    vi.stubEnv('NODE_ENV', 'development');
    vi.stubEnv('AUTH_SECRET', 'dev-only-secret-change-me');
    const { serverEnv } = await importEnv();
    expect(serverEnv.APP_URL).toBe('http://localhost:3000');
    expect(serverEnv.OPENAI_MODEL).toBe('gpt-4o-mini');
    expect(serverEnv.DATABASE_URL).toBe('./data/app.db');
  });

  it('生产环境使用开发默认密钥时启动即报错', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('AUTH_SECRET', 'dev-only-secret-change-me');
    await expect(importEnv()).rejects.toThrow(/AUTH_SECRET/);
  });

  it('生产环境配置强随机密钥时通过', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('AUTH_SECRET', 'a'.repeat(32));
    const { serverEnv } = await importEnv();
    expect(serverEnv.NODE_ENV).toBe('production');
  });

  it('GitHub OAuth 凭据齐全时 githubOAuthEnabled 为 true', async () => {
    vi.stubEnv('NODE_ENV', 'development');
    vi.stubEnv('AUTH_SECRET', 's');
    vi.stubEnv('AUTH_GITHUB_ID', 'id');
    vi.stubEnv('AUTH_GITHUB_SECRET', 'secret');
    const { githubOAuthEnabled } = await importEnv();
    expect(githubOAuthEnabled).toBe(true);
  });

  it('缺少任一 GitHub 凭据时 githubOAuthEnabled 为 false（登录入口降级）', async () => {
    vi.stubEnv('NODE_ENV', 'development');
    vi.stubEnv('AUTH_SECRET', 's');
    vi.stubEnv('AUTH_GITHUB_ID', 'id');
    vi.stubEnv('AUTH_GITHUB_SECRET', undefined); // stubEnv(undefined) = 从环境删除该键
    const { githubOAuthEnabled } = await importEnv();
    expect(githubOAuthEnabled).toBe(false);
  });
});
