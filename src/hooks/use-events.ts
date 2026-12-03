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
  createdAt: string;
  updatedAt: string;
}

export function eventsKey(start: string, end: string) {
  return ['events', start, end] as const;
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

export function useCreateEvent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: {
      title: string;
      startAt: string;
      endAt: string;
      description?: string | null;
    }) => apiFetch<CalendarEvent>('/api/events', { method: 'POST', body: JSON.stringify(input) }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['events'] });
      toast.success('日程已创建');
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : '创建失败'),
  });
}

export function useDeleteEvent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiFetch<void>(`/api/events/${id}`, { method: 'DELETE' }),
    // 删除影响任意区间缓存，直接整体失效
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['events'] });
      toast.success('日程已删除');
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : '删除失败'),
  });
}
