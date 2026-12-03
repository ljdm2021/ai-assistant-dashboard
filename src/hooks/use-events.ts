'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { apiFetch } from '@/lib/api-client';

/**
 * 日程资源域 hooks。
 * 列表按 [start, end) 区间查询，区间参与 queryKey —— 切换周自动重新拉取。
 */

export interface CalendarEvent {
  id: string;
  title: string;
  description: string | null;
  startAt: string;
  endAt: string;
  /** 关联待办 ID；null 表示未关联 */
  todoId: string | null;
  /** 关联待办标题（服务端 join 带回，未关联时为 null） */
  todoTitle: string | null;
  createdAt: string;
  updatedAt: string;
}

export function eventsKey(start: string, end: string) {
  return ['events', start, end] as const;
}

/** 某待办已安排时段的 queryKey 前缀（写操作按前缀整体失效） */
function todoEventsKey(todoId: string) {
  return ['todo-events', todoId] as const;
}

export function useEvents(start: string, end: string) {
  return useQuery({
    queryKey: eventsKey(start, end),
    queryFn: () => {
      const params = new URLSearchParams({ start, end });
      return apiFetch<CalendarEvent[]>(`/api/events?${params}`);
    },
  });
}

/** 某待办已安排的时段（详情弹层展示用） */
export function useTodoEvents(todoId: string) {
  return useQuery({
    queryKey: todoEventsKey(todoId),
    queryFn: () => apiFetch<CalendarEvent[]>(`/api/todos/${todoId}/events`),
  });
}

export function useCreateEvent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      title: string;
      startAt: string;
      endAt: string;
      description?: string | null;
      todoId?: string | null;
    }) => apiFetch<CalendarEvent>('/api/events', { method: 'POST', body: JSON.stringify(input) }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['events'] });
      void qc.invalidateQueries({ queryKey: ['todo-events'] });
      toast.success('日程已创建');
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : '创建失败'),
  });
}

export function useDeleteEvent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiFetch<void>(`/api/events/${id}`, { method: 'DELETE' }),
    // 删除影响任意区间与待办时段缓存，直接整体失效
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['events'] });
      void qc.invalidateQueries({ queryKey: ['todo-events'] });
      toast.success('日程已删除');
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : '删除失败'),
  });
}

/**
 * 更新日程（标题/描述/起止时间/关联待办）：乐观更新。
 * 日程缓存按周区间切分（翻过的周可能残留多个区间），逐个改写后失败统一回滚。
 */
export function useUpdateEvent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      ...patch
    }: { id: string } & Partial<
      Pick<CalendarEvent, 'title' | 'description' | 'startAt' | 'endAt' | 'todoId'>
    >) =>
      apiFetch<CalendarEvent>(`/api/events/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      }),
    onMutate: async ({ id, ...patch }) => {
      await qc.cancelQueries({ queryKey: ['events'] });
      const snapshots = qc.getQueriesData<CalendarEvent[]>({ queryKey: ['events'] });
      for (const [key] of snapshots) {
        qc.setQueryData<CalendarEvent[]>(key, (old) =>
          old?.map((ev) => (ev.id === id ? { ...ev, ...patch } : ev)),
        );
      }
      return { snapshots };
    },
    onError: (err, _vars, ctx) => {
      ctx?.snapshots.forEach(([key, data]) => qc.setQueryData(key, data));
      toast.error(err instanceof Error ? err.message : '保存失败，已恢复');
    },
    onSuccess: () => toast.success('日程已保存'),
    onSettled: () => {
      // todoId 变更会改变 join 出的 todoTitle，交给失效重取对齐
      void qc.invalidateQueries({ queryKey: ['events'] });
      void qc.invalidateQueries({ queryKey: ['todo-events'] });
    },
  });
}

/** 取消日程与待办的关联（待办详情弹层的 ✕） */
export function useUnlinkEvent(todoId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (eventId: string) =>
      apiFetch<CalendarEvent>(`/api/events/${eventId}`, {
        method: 'PATCH',
        body: JSON.stringify({ todoId: null }),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['events'] });
      void qc.invalidateQueries({ queryKey: todoEventsKey(todoId) });
      toast.success('已取消关联');
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : '操作失败'),
  });
}
