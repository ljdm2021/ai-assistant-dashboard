import { and, asc, eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { db } from '@/db';
import { chats, messages } from '@/db/schema';
import { ApiError, handleApiError, requireUserId } from '@/lib/api-utils';

interface RouteContext {
  params: Promise<{ id: string }>;
}

/** GET /api/chats/[id] — 会话详情 + 全部消息（仅限本人） */
export async function GET(_req: Request, { params }: RouteContext) {
  try {
    const userId = await requireUserId();
    const { id } = await params;

    const [chat] = await db
      .select()
      .from(chats)
      .where(and(eq(chats.id, id), eq(chats.userId, userId)))
      .limit(1);
    if (!chat) throw new ApiError(404, '会话不存在');

    const rows = await db
      .select({
        id: messages.id,
        role: messages.role,
        content: messages.content,
        createdAt: messages.createdAt,
      })
      .from(messages)
      .where(eq(messages.chatId, chat.id))
      .orderBy(asc(messages.createdAt));

    return NextResponse.json({ chat, messages: rows.filter((m) => m.role !== 'tool') });
  } catch (err) {
    return handleApiError(err);
  }
}

/** DELETE /api/chats/[id] — 删除会话（消息级联删除） */
export async function DELETE(_req: Request, { params }: RouteContext) {
  try {
    const userId = await requireUserId();
    const { id } = await params;

    const [deleted] = await db
      .delete(chats)
      .where(and(eq(chats.id, id), eq(chats.userId, userId)))
      .returning();
    if (!deleted) throw new ApiError(404, '会话不存在');

    return new NextResponse(null, { status: 204 });
  } catch (err) {
    return handleApiError(err);
  }
}
