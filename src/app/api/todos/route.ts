import { randomUUID } from 'node:crypto';
import { desc, eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { db } from '@/db';
import { todos } from '@/db/schema';
import { handleApiError, requireUserId } from '@/lib/api-utils';
import { createTodoSchema } from '@/lib/validators';

/** GET /api/todos — 当前用户待办列表 */
export async function GET() {
  try {
    const userId = await requireUserId();
    const rows = await db
      .select()
      .from(todos)
      .where(eq(todos.userId, userId))
      .orderBy(desc(todos.createdAt));
    return NextResponse.json(rows);
  } catch (err) {
    return handleApiError(err);
  }
}

/** POST /api/todos — 创建待办 */
export async function POST(req: Request) {
  try {
    const userId = await requireUserId();
    const body = createTodoSchema.parse(await req.json());

    const [created] = await db
      .insert(todos)
      .values({
        id: randomUUID(),
        userId,
        title: body.title,
        description: body.description ?? null,
        priority: body.priority,
        dueDate: body.dueDate ?? null,
      })
      .returning();

    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
