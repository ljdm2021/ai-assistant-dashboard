// 跨平台的 bundle 分析脚本：等价于 bash 下的 ANALYZE=true next build（webpack 构建）
process.env.ANALYZE = 'true';
const { spawnSync } = await import('node:child_process');
const { fileURLToPath } = await import('node:url');
const nextBin = fileURLToPath(new URL('../node_modules/next/dist/bin/next', import.meta.url));

const r = spawnSync(process.execPath, [nextBin, 'build'], { stdio: 'inherit' });
process.exit(r.status ?? 1);
