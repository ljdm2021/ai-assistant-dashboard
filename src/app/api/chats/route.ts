import { randomUUID } from 'node:crypto';
import { desc, eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { db } from '@/db';
import { chats } from '@/db/schema';
import { handleApiError, requireUserId } from '@/lib/api-utils';

/** GET /api/chats — 当前用户会话列表（按最近更新排序） */
export async function GET() {
  try {
    const userId = await requireUserId();
    const rows = await db
      .select({
        id: chats.id,
        title: chats.title,
        createdAt: chats.createdAt,
        updatedAt: chats.updatedAt,
      })
      .from(chats)
      .where(eq(chats.userId, userId))
      .orderBy(desc(chats.updatedAt));
    return NextResponse.json(rows);
  } catch (err) {
    return handleApiError(err);
  }
}

/** POST /api/chats — 手动创建空会话 */
export async function POST() {
  try {
    const userId = await requireUserId();
    const [created] = await db
      .insert(chats)
      .values({ id: randomUUID(), userId, title: '新会话' })
      .returning();
    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
