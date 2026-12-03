import analyzer from '@next/bundle-analyzer';
import type { NextConfig } from 'next';

// 导入即触发 zod 环境变量校验：env 非法时构建/启动直接失败（fail fast）
import './src/lib/env';

/**
 * 包体积分析（阶段五 5.2）：
 * ANALYZE=true 时用 @next/bundle-analyzer 包裹配置，构建后产出报告到 .next/analyze；
 * 注意 bundle-analyzer 基于 webpack 的 stats，须配合 webpack 构建
 * （`pnpm analyze`，不带 --turbopack），日常 build/dev 仍走 Turbopack 不受影响。
 */
const nextConfig: NextConfig =
  process.env.ANALYZE === 'true' ? analyzer({ enabled: true, analyzerMode: 'static' })({}) : {};

export default nextConfig;
