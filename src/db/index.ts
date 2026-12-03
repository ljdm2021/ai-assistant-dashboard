import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { serverEnv } from '@/lib/env';
import * as schema from './schema';

function createDb() {
  const dbPath = resolve(serverEnv.DATABASE_URL);
  // SQLite 不会自动创建父目录，提前确保存在
  mkdirSync(dirname(dbPath), { recursive: true });
  const sqlite = new Database(dbPath);
  // WAL 模式：读写不互斥，Web 应用并发读场景的标准配置
  sqlite.pragma('journal_mode = WAL');
  sqlite.pragma('foreign_keys = ON');
  return drizzle(sqlite, { schema });
}

type DrizzleDb = ReturnType<typeof createDb>;

/**
 * 开发环境热重载会反复执行本模块，用 globalThis 缓存单例，
 * 避免 WAL 模式下多连接/文件句柄泄漏。
 */
const globalForDb = globalThis as unknown as { __drizzleDb?: DrizzleDb };

export const db: DrizzleDb = globalForDb.__drizzleDb ?? createDb();

if (process.env.NODE_ENV !== 'production') {
  globalForDb.__drizzleDb = db;
}
