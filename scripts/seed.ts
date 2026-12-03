import { randomUUID } from 'node:crypto';
import { db } from '../src/db';
import { users } from '../src/db/schema';

/**
 * 种子数据：只创建开发登录用的默认用户。
 * 不预置任何待办/日程，保证"清库后空状态"可验证（自查清单要求）。
 */
async function main() {
  const devUser = {
    id: randomUUID(),
    email: 'dev@local.test',
    name: '开发用户',
  };

  await db
    .insert(users)
    .values(devUser)
    .onConflictDoUpdate({ target: users.email, set: { name: devUser.name } });

  console.log(`seeded dev user: ${devUser.email}`);
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
