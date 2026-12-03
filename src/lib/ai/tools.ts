import { randomUUID } from 'node:crypto';
import { and, count, eq, gte, lte } from 'drizzle-orm';
import { endOfWeek, startOfDay } from 'date-fns';
import { z } from 'zod';
import { db } from '@/db';
import { events, todos } from '@/db/schema';
import { createTodoSchema } from '@/lib/validators';

/**
 * AI Function Calling 工具集（项目最大亮点：AI 可直接操作用户数据）。
 * schema 定义面向 LLM（JSON Schema），执行复用后端校验器，两处共用一份语义。
 */

export const toolDefinitions = [
  {
    type: 'function' as const,
    function: {
      name: 'create_todo',
      description: '为用户创建一条待办事项。当用户表达"要做某事/记得做/加个任务"时调用。',
      parameters: {
        type: 'object',
        properties: {
          title: { type: 'string', description: '待办标题，简洁明确' },
          priority: {
            type: 'string',
            enum: ['low', 'medium', 'high'],
            description: '优先级，默认 medium',
          },
          dueDate: { type: 'string', description: '截止日期，ISO 8601 格式，用户未提及时省略' },
        },
        required: ['title'],
      },
    },
  },
  {
    type: 'function' as const,
    function: {
      name: 'list_events',
      description: '查询用户指定时间区间内的日程安排。',
      parameters: {
        type: 'object',
        properties: {
          start: { type: 'string', description: '开始时间，ISO 8601' },
          end: { type: 'string', description: '结束时间，ISO 8601' },
        },
        required: ['start', 'end'],
      },
    },
  },
  {
    type: 'function' as const,
    function: {
      name: 'summarize_week',
      description:
        '汇总本周待办完成情况与未来一周日程。当用户问"我这周怎么样/帮我总结一下"时调用。',
      parameters: { type: 'object', properties: {} },
    },
  },
];

export interface ToolResult {
  ok: boolean;
  data?: unknown;
  error?: string;
}

/** 工具执行入口：错误不抛出而是作为结果回填给模型，让模型自行向用户解释 */
export async function executeTool(
  name: string,
  args: Record<string, unknown>,
  userId: string,
): Promise<ToolResult> {
  try {
    switch (name) {
      case 'create_todo': {
        const input = createTodoSchema.parse(args);
        const [created] = await db
          .insert(todos)
          .values({
            id: randomUUID(),
            userId,
            title: input.title,
            description: input.description ?? null,
            priority: input.priority,
            dueDate: input.dueDate ?? null,
          })
          .returning();
        return { ok: true, data: created };
      }

      case 'list_events': {
        const { start, end } = z
          .object({ start: z.coerce.date(), end: z.coerce.date() })
          .parse(args);
        const rows = await db
          .select({
            title: events.title,
            startAt: events.startAt,
            endAt: events.endAt,
          })
          .from(events)
          .where(
            and(eq(events.userId, userId), gte(events.startAt, start), lte(events.startAt, end)),
          )
          .orderBy(events.startAt);
        return { ok: true, data: rows };
      }

      case 'summarize_week': {
        const weekStart = startOfDay(new Date());
        const weekEnd = endOfWeek(weekStart, { weekStartsOn: 1 });
        const [completedRows, pendingRows, upcoming] = await Promise.all([
          db
            .select({ value: count() })
            .from(todos)
            .where(and(eq(todos.userId, userId), eq(todos.completed, true))),
          db
            .select({ value: count() })
            .from(todos)
            .where(and(eq(todos.userId, userId), eq(todos.completed, false))),
          db
            .select({ title: events.title, startAt: events.startAt })
            .from(events)
            .where(
              and(
                eq(events.userId, userId),
                gte(events.startAt, new Date()),
                lte(events.startAt, weekEnd),
              ),
            )
            .orderBy(events.startAt)
            .limit(20),
        ]);
        return {
          ok: true,
          data: {
            completedTodos: completedRows[0]?.value ?? 0,
            pendingTodos: pendingRows[0]?.value ?? 0,
            upcomingEvents: upcoming,
          },
        };
      }

      default:
        return { ok: false, error: `未知工具：${name}` };
    }
  } catch (err) {
    // zod 错误的 message 是 JSON 数组串，提取首条人话消息回传给模型
    return {
      ok: false,
      error:
        err instanceof z.ZodError
          ? (err.issues[0]?.message ?? '参数校验失败')
          : err instanceof Error
            ? err.message
            : '工具执行失败',
    };
  }
}
