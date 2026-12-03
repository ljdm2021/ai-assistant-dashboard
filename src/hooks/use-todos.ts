'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { apiFetch } from '@/lib/api-client';

/**
 * 待办资源域 hooks：查询缓存 + 乐观更新 mutation。
 * queryKey 约定：['todos'] 为列表；失效策略：任何写操作后失效列表与仪表盘统计。
 */

export interface Todo {
  id: string;
  title: string;
  description: string | null;
  priority: 'low' | 'medium' | 'high';
  completed: boolean;
  dueDate: string | null;
  createdAt: string;
  updatedAt: string;
}

const todosKey = ['todos'] as const;

export function useTodos() {
  return useQuery({
    queryKey: todosKey,
    queryFn: () => apiFetch<Todo[]>('/api/todos'),
  });
}

export function useCreateTodo() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      title: string;
      description?: string | null;
      priority?: Todo['priority'];
      dueDate?: string | null;
    }) => apiFetch<Todo>('/api/todos', { method: 'POST', body: JSON.stringify(input) }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: todosKey });
      toast.success('待办已创建');
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : '创建失败'),
  });
}

/**
 * 勾选/取消完成：乐观更新。
 * onMutate 先改缓存（UI 零延迟）→ 失败回滚快照 + toast → 结束后向服务端对账。
 */
export function useToggleTodo() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, completed }: { id: string; completed: boolean }) =>
      apiFetch<Todo>(`/api/todos/${id}`, { method: 'PATCH', body: JSON.stringify({ completed }) }),
    onMutate: async ({ id, completed }) => {
      await qc.cancelQueries({ queryKey: todosKey });
      const previous = qc.getQueryData<Todo[]>(todosKey);
      qc.setQueryData<Todo[]>(todosKey, (old) =>
        old?.map((t) => (t.id === id ? { ...t, completed } : t)),
      );
      return { previous };
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.previous) {
        qc.setQueryData(todosKey, ctx.previous);
      }
      toast.error(err instanceof Error ? err.message : '更新失败，已恢复');
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: todosKey });
    },
  });
}

/**
 * 更新待办字段（标题/描述/优先级/截止日期/完成态）：乐观更新。
 * 弹层编辑保存走这里——先改缓存让列表即时反映，失败回滚快照。
 */
export function useUpdateTodo() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      ...patch
    }: { id: string } & Partial<
      Pick<Todo, 'title' | 'description' | 'priority' | 'completed' | 'dueDate'>
    >) => apiFetch<Todo>(`/api/todos/${id}`, { method: 'PATCH', body: JSON.stringify(patch) }),
    onMutate: async ({ id, ...patch }) => {
      await qc.cancelQueries({ queryKey: todosKey });
      const previous = qc.getQueryData<Todo[]>(todosKey);
      qc.setQueryData<Todo[]>(todosKey, (old) =>
        old?.map((t) =>
          t.id === id ? { ...t, ...patch, updatedAt: new Date().toISOString() } : t,
        ),
      );
      return { previous };
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.previous) {
        qc.setQueryData(todosKey, ctx.previous);
      }
      toast.error(err instanceof Error ? err.message : '保存失败，已恢复');
    },
    onSuccess: () => toast.success('待办已保存'),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: todosKey });
    },
  });
}

export function useDeleteTodo() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiFetch<void>(`/api/todos/${id}`, { method: 'DELETE' }),
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: todosKey });
      const previous = qc.getQueryData<Todo[]>(todosKey);
      qc.setQueryData<Todo[]>(todosKey, (old) => old?.filter((t) => t.id !== id));
      return { previous };
    },
    onError: (err, _id, ctx) => {
      if (ctx?.previous) {
        qc.setQueryData(todosKey, ctx.previous);
      }
      toast.error(err instanceof Error ? err.message : '删除失败，已恢复');
    },
    onSuccess: () => toast.success('待办已删除'),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: todosKey });
    },
  });
}
