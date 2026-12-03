import { defineConfig } from '@playwright/test';

/**
 * Playwright 配置（阶段六 6.1）：
 * - E2E 跑生产构建（next start）而非 dev server：测的是真实交付物，体积/渲染行为与线上一致
 * - 独立 SQLite 库（./data/e2e.db）+ ALLOW_DEV_LOGIN 开关 + 假 OPENAI key 全部经 env 注入，
 *   只作用于测试进程，不污染开发环境
 * - 主链路测试共享登录态与数据，workers=1 串行执行
 */
const PORT = 3100;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  globalSetup: './e2e/global-setup.ts',
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    locale: 'zh-CN',
    timezoneId: 'Asia/Shanghai',
    // 失败时保留 trace，本地 npx playwright show-report 可回放操作序列
    trace: 'retain-on-failure',
  },
  expect: { timeout: 10_000 },
  webServer: {
    command: `pnpm next start -p ${PORT}`,
    port: PORT,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: {
      ...process.env,
      DATABASE_URL: './data/e2e.db',
      ALLOW_DEV_LOGIN: '1',
      // 假 key 只为让聊天页走 ChatClient 分支；真实请求会被 Playwright route 拦截，不会外发
      OPENAI_API_KEY: 'e2e-mock-key',
      APP_URL: `http://127.0.0.1:${PORT}`,
    },
  },
});
