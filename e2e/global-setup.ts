import { execSync } from 'node:child_process';
import { existsSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';

/** E2E 独立 SQLite 库（与开发库 ./data/app.db 完全隔离，测试数据可随删随建） */
export const E2E_DB_URL = './data/e2e.db';

export default function globalSetup() {
  const dbFile = resolve(E2E_DB_URL);
  // 连同 WAL/SHM 附属文件一起清除，保证每次运行都是全新库
  for (const suffix of ['', '-wal', '-shm']) {
    const file = `${dbFile}${suffix}`;
    if (existsSync(file)) rmSync(file);
  }

  const env = { ...process.env, DATABASE_URL: E2E_DB_URL };
  execSync('pnpm db:migrate', { env, stdio: 'inherit' });
  execSync('pnpm db:seed', { env, stdio: 'inherit' });
  console.log('[e2e] 数据库已初始化:', E2E_DB_URL);
}
