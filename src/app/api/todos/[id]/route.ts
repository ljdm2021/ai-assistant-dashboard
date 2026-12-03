import { and, eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { db } from '@/db';
import { todos } from '@/db/schema';
import { ApiError, handleApiError, requireUserId } from '@/lib/api-utils';
import { updateTodoSchema } from '@/lib/validators';

interface RouteContext {
  params: Promise<{ id: string }>;
}

/** PATCH /api/todos/[id] — 更新待办（仅限本人数据） */
export async function PATCH(req: Request, { params }: RouteContext) {
  try {
    const userId = await requireUserId();
    const { id } = await params;
    const body = updateTodoSchema.parse(await req.json());

    const [updated] = await db
      .update(todos)
      .set({
        ...(body.title !== undefined && { title: body.title }),
        ...(body.description !== undefined && { description: body.description ?? null }),
        ...(body.priority !== undefined && { priority: body.priority }),
        ...(body.completed !== undefined && { completed: body.completed }),
        ...(body.dueDate !== undefined && { dueDate: body.dueDate ?? null }),
        updatedAt: new Date(),
      })
      .where(and(eq(todos.id, id), eq(todos.userId, userId)))
      .returning();

    if (!updated) {
      throw new ApiError(404, '待办不存在');
    }
    return NextResponse.json(updated);
  } catch (err) {
    return handleApiError(err);
  }
}

/** DELETE /api/todos/[id] — 删除待办（仅限本人数据） */
export async function DELETE(_req: Request, { params }: RouteContext) {
  try {
    const userId = await requireUserId();
    const { id } = await params;

    const [deleted] = await db
      .delete(todos)
      .where(and(eq(todos.id, id), eq(todos.userId, userId)))
      .returning();

    if (!deleted) {
      throw new ApiError(404, '待办不存在');
    }
    return new NextResponse(null, { status: 204 });
  } catch (err) {
    return handleApiError(err);
  }
}
