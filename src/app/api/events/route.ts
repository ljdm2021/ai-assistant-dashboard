import { randomUUID } from 'node:crypto';
import { and, asc, eq, gte, lte } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { db } from '@/db';
import { events } from '@/db/schema';
import { handleApiError, requireUserId } from '@/lib/api-utils';
import { createEventSchema } from '@/lib/validators';

/** GET /api/events?start=&end= — 查询区间内日程（ISO 时间，可选） */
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

    const rows = await db
      .select()
      .from(events)
      .where(and(...conditions))
      .orderBy(asc(events.startAt));
    return NextResponse.json(rows);
  } catch (err) {
    return handleApiError(err);
  }
}

/** POST /api/events — 创建日程 */
export async function POST(req: Request) {
  try {
    const userId = await requireUserId();
    const body = createEventSchema.parse(await req.json());

    const [created] = await db
      .insert(events)
      .values({
        id: randomUUID(),
        userId,
        title: body.title,
        description: body.description ?? null,
        startAt: body.startAt,
        endAt: body.endAt,
      })
      .returning();

    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
