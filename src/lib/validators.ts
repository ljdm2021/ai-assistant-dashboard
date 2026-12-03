import { z } from 'zod';

/**
 * API 入参校验 schema。
 * 日期统一接受 ISO 字符串并 coerce 为 Date（SQLite 以 timestamp_ms 存储整数）。
 */

export const prioritySchema = z.enum(['low', 'medium', 'high']);

export const createTodoSchema = z.object({
  title: z.string().trim().min(1, '标题不能为空').max(200, '标题最长 200 字'),
  description: z.string().trim().max(2000).nullish(),
  priority: prioritySchema.default('medium'),
  /** ISO 时间字符串或 null */
  dueDate: z.coerce.date().nullish(),
});

export const updateTodoSchema = z
  .object({
    title: z.string().trim().min(1).max(200).optional(),
    description: z.string().trim().max(2000).nullish(),
    priority: prioritySchema.optional(),
    completed: z.boolean().optional(),
    dueDate: z.coerce.date().nullish(),
  })
  .refine((v) => Object.values(v).some((x) => x !== undefined), {
    message: '至少提供一个更新字段',
  });

export const createEventSchema = z
  .object({
    title: z.string().trim().min(1, '标题不能为空').max(200, '标题最长 200 字'),
    description: z.string().trim().max(2000).nullish(),
    startAt: z.coerce.date(),
    endAt: z.coerce.date(),
    /** 可选关联待办 ID（服务端校验归属） */
    todoId: z.uuid('待办 ID 格式不正确').nullish(),
  })
  .refine((v) => v.endAt.getTime() > v.startAt.getTime(), {
    message: '结束时间必须晚于开始时间',
    path: ['endAt'],
  });

export const updateEventSchema = z
  .object({
    title: z.string().trim().min(1).max(200).optional(),
    description: z.string().trim().max(2000).nullish(),
    startAt: z.coerce.date().optional(),
    endAt: z.coerce.date().optional(),
    /** null 表示取消关联 */
    todoId: z.uuid('待办 ID 格式不正确').nullish(),
  })
  .refine((v) => Object.values(v).some((x) => x !== undefined), {
    message: '至少提供一个更新字段',
  })
  .refine(
    (v) => {
      if (v.startAt && v.endAt) return v.endAt.getTime() > v.startAt.getTime();
      return true;
    },
    { message: '结束时间必须晚于开始时间', path: ['endAt'] },
  );

export type CreateTodoInput = z.infer<typeof createTodoSchema>;
export type UpdateTodoInput = z.infer<typeof updateTodoSchema>;
export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
