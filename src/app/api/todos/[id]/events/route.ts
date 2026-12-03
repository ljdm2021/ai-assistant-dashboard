import { and, asc, eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { db } from '@/db';
import { events } from '@/db/schema';
import { handleApiError, requireUserId } from '@/lib/api-utils';

interface RouteContext {
  params: Promise<{ id: string }>;
}

/** GET /api/todos/[id]/events — 该待办已安排的时段（仅限本人待办） */
export async function GET(_req: Request, { params }: RouteContext) {
  try {
    const userId = await requireUserId();
    const { id } = await params;

    // 直接按 userId 过滤：他人待办返回空数组（等价于「无关联时段」，不泄露存在性）
    const rows = await db
      .select()
      .from(events)
      .where(and(eq(events.todoId, id), eq(events.userId, userId)))
      .orderBy(asc(events.startAt));

    return NextResponse.json(rows);
  } catch (err) {
    return handleApiError(err);
  }
}
