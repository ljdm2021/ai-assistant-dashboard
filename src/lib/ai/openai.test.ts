import { afterEach, describe, expect, it, vi } from 'vitest';

/**
 * getOpenAI 是密钥进入 SDK 的唯一入口：
 * 未配置 key 返回 null（调用方降级），配置后 client 指向兼容网关。
 */

afterEach(() => {
  vi.resetModules();
  vi.unstubAllEnvs();
});

async function importOpenAI() {
  return import('./openai');
}

describe('getOpenAI', () => {
  it('未配置 OPENAI_API_KEY 时返回 null 且 aiEnabled=false', async () => {
    vi.stubEnv('NODE_ENV', 'development');
    vi.stubEnv('AUTH_SECRET', 's');
    vi.stubEnv('OPENAI_API_KEY', undefined);
    const { getOpenAI, aiEnabled } = await importOpenAI();
    expect(getOpenAI()).toBeNull();
    expect(aiEnabled).toBe(false);
  });

  it('配置 key 后返回实例并使用自定义 BASE_URL/MODEL（兼容网关切换）', async () => {
    vi.stubEnv('NODE_ENV', 'development');
    vi.stubEnv('AUTH_SECRET', 's');
    vi.stubEnv('OPENAI_API_KEY', 'sk-test');
    vi.stubEnv('OPENAI_BASE_URL', 'https://dashscope.aliyuncs.com/compatible-mode/v1');
    vi.stubEnv('OPENAI_MODEL', 'qwen-plus');
    const { getOpenAI, aiEnabled, AI_MODEL } = await importOpenAI();
    const client = getOpenAI();
    expect(client).not.toBeNull();
    expect(aiEnabled).toBe(true);
    expect(AI_MODEL).toBe('qwen-plus');
    expect(client?.baseURL).toBe('https://dashscope.aliyuncs.com/compatible-mode/v1');
  });
});
