// 工具脚本：以参数数组方式调用 Lighthouse（避免 PowerShell 引号问题），cookie 从 lh-mint-session 产出的临时配置读取
// 用法：node scripts/lh-run.mjs <url> <output.json>（需先 node scripts/lh-mint-session.mjs）
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const [url, outPath] = process.argv.slice(2);
if (!url || !outPath) {
  console.error('usage: node tmp-lh-run.mjs <url> <output.json>');
  process.exit(1);
}

const cfg = JSON.parse(
  readFileSync(join(process.env.TEMP ?? '/tmp', 'lh-headers-config.json'), 'utf8'),
);
const cookie = cfg.settings.extraHeaders.Cookie;

const cli = fileURLToPath(new URL('../node_modules/lighthouse/cli/index.js', import.meta.url));

const r = spawnSync(
  process.execPath,
  [
    cli,
    url,
    '--extra-headers',
    JSON.stringify({ Cookie: cookie }),
    '--output',
    'json',
    '--output-path',
    outPath,
    '--only-categories',
    'performance,accessibility,best-practices,seo',
    '--chrome-flags',
    '--headless=new',
    '--quiet',
  ],
  { stdio: 'inherit' },
);
process.exit(r.status ?? 1);
