import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

/**
 * Vitest 配置（阶段六 6.2）：
 * - node 环境：被测对象是纯函数与服务端模块，无需 DOM
 * - 覆盖率只统计 src/lib（逻辑密度最高的层）；组件快照测试价值低，不纳入门槛
 * - 60% 门槛写进配置，CI/本地跑覆盖率即自动把关
 */
export default defineConfig({
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/lib/**/*.ts'],
      thresholds: { lines: 60, functions: 60, statements: 60, branches: 60 },
    },
  },
});
