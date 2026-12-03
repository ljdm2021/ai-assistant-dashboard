import { and, eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { db } from '@/db';
import { events } from '@/db/schema';
import { ApiError, handleApiError, requireUserId } from '@/lib/api-utils';
import { updateEventSchema } from '@/lib/validators';

interface RouteContext {
  params: Promise<{ id: string }>;
}

/** PATCH /api/events/[id] — 更新日程（仅限本人数据） */
export async function PATCH(req: Request, { params }: RouteContext) {
  try {
    const userId = await requireUserId();
    const { id } = await params;
    const body = updateEventSchema.parse(await req.json());

    const [updated] = await db
      .update(events)
      .set({
        ...(body.title !== undefined && { title: body.title }),
        ...(body.description !== undefined && { description: body.description ?? null }),
        ...(body.startAt !== undefined && { startAt: body.startAt }),
        ...(body.endAt !== undefined && { endAt: body.endAt }),
        updatedAt: new Date(),
      })
      .where(and(eq(events.id, id), eq(events.userId, userId)))
      .returning();

    if (!updated) {
      throw new ApiError(404, '日程不存在');
    }
    return NextResponse.json(updated);
  } catch (err) {
    return handleApiError(err);
  }
}

/** DELETE /api/events/[id] — 删除日程（仅限本人数据） */
export async function DELETE(_req: Request, { params }: RouteContext) {
  try {
    const userId = await requireUserId();
    const { id } = await params;

    const [deleted] = await db
      .delete(events)
      .where(and(eq(events.id, id), eq(events.userId, userId)))
      .returning();

    if (!deleted) {
      throw new ApiError(404, '日程不存在');
    }
    return new NextResponse(null, { status: 204 });
  } catch (err) {
    return handleApiError(err);
  }
}
