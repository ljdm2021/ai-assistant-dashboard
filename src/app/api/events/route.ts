import { randomUUID } from 'node:crypto';
import { and, asc, eq, gte, lte } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { db } from '@/db';
import { events, todos } from '@/db/schema';
import { ApiError, handleApiError, requireUserId } from '@/lib/api-utils';
import { createEventSchema } from '@/lib/validators';

/** GET /api/events?start=&end= — 查询区间内日程（含关联待办标题，ISO 时间可选） */
export async function GET(req: Request) {
  try {
    const userId = await requireUserId();
    const { searchParams } = new URL(req.url);
    const start = searchParams.get('start');
    const end = searchParams.get('end');

    const startAt = start ? new Date(start) : undefined;
    const endAt = end ? new Date(end) : undefined;

    // 所有查询强制带 userId 过滤（水平越权防线）
    const conditions = [eq(events.userId, userId)];
    if (startAt && !Number.isNaN(startAt.getTime())) {
      conditions.push(gte(events.startAt, startAt));
    }
    if (endAt && !Number.isNaN(endAt.getTime())) {
      conditions.push(lte(events.startAt, endAt));
    }

    // leftJoin 带回关联待办标题：日历事件卡直接展示，避免前端二次请求
    const rows = await db
      .select({
        id: events.id,
        title: events.title,
        description: events.description,
        startAt: events.startAt,
        endAt: events.endAt,
        todoId: events.todoId,
        todoTitle: todos.title,
        createdAt: events.createdAt,
        updatedAt: events.updatedAt,
      })
      .from(events)
      .leftJoin(todos, eq(events.todoId, todos.id))
      .where(and(...conditions))
      .orderBy(asc(events.startAt));
    return NextResponse.json(rows);
  } catch (err) {
    return handleApiError(err);
  }
}

/** POST /api/events — 创建日程（可选关联待办） */
export async function POST(req: Request) {
  try {
    const userId = await requireUserId();
    const body = createEventSchema.parse(await req.json());

    // 关联校验：待办必须存在且属于当前用户（防越权挂链）
    if (body.todoId) {
      const [todo] = await db
        .select({ id: todos.id })
        .from(todos)
        .where(and(eq(todos.id, body.todoId), eq(todos.userId, userId)));
      if (!todo) {
        throw new ApiError(404, '关联的待办不存在');
      }
    }

    const [created] = await db
      .insert(events)
      .values({
        id: randomUUID(),
        userId,
        title: body.title,
        description: body.description ?? null,
        startAt: body.startAt,
        endAt: body.endAt,
        todoId: body.todoId ?? null,
      })
      .returning();

    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
