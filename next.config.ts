import type { NextConfig } from 'next';

// 导入即触发 zod 环境变量校验：env 非法时构建/启动直接失败（fail fast）
import './src/lib/env';

const nextConfig: NextConfig = {};

export default nextConfig;
