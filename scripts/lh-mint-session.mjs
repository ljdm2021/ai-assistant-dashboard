// 工具脚本：为 Lighthouse 铸造本地 dev 用户的 Auth.js 会话 cookie（只写临时文件，不回显）。
// 用途：仪表盘页面在登录墙内，Lighthouse 需要会话才能测量真实首屏。
//   node scripts/lh-mint-session.mjs
//   node scripts/lh-run.mjs http://localhost:3000/ out.json
import { readFileSync, writeFileSync } from 'node:fs';
import Database from 'better-sqlite3';
import { encode } from '../node_modules/.pnpm/@auth+core@0.41.3/node_modules/@auth/core/jwt.js';
import { homedir } from 'node:os';
import { join } from 'node:path';

const envText = readFileSync('./.env', 'utf8');
const env = Object.fromEntries(
  envText
    .split(/\r?\n/)
    .filter((l) => l.includes('='))
    .map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]),
);
const secret = env.AUTH_SECRET;
if (!secret) {
  console.error('AUTH_SECRET missing');
  process.exit(1);
}

const db = new Database('./data/app.db');
const user = db.prepare("SELECT id, email, name FROM users WHERE email = 'dev@local.test'").get();
db.close();
if (!user) {
  console.error('dev user missing');
  process.exit(1);
}

const cookieName = 'authjs.session-token';
const token = await encode({
  token: { sub: user.id, uid: user.id, email: user.email, name: user.name },
  secret,
  salt: cookieName,
});

const configPath = join(homedir(), 'AppData', 'Local', 'Temp', 'lh-headers-config.json');
writeFileSync(
  configPath,
  JSON.stringify({ settings: { extraHeaders: { Cookie: `${cookieName}=${token}` } } }),
);
console.log('config written:', configPath);
