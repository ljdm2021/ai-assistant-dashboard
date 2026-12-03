'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { apiFetch } from '@/lib/api-client';

/**
 * 会话资源域 hooks：多会话列表 + 单会话消息查询。
 */

export interface ChatSummary {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessageRow {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
}

const chatsKey = ['chats'] as const;

export function useChats() {
  return useQuery({ queryKey: chatsKey, queryFn: () => apiFetch<ChatSummary[]>('/api/chats') });
}

export function useCreateChat() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => apiFetch<ChatSummary>('/api/chats', { method: 'POST' }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: chatsKey }),
    onError: (err) => toast.error(err.message),
  });
}

export function useDeleteChat() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiFetch<void>(`/api/chats/${id}`, { method: 'DELETE' }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: chatsKey }),
    onError: (err) => toast.error(err.message),
  });
}

export function useChatMessages(chatId: string | null) {
  return useQuery({
    queryKey: ['chats', chatId, 'messages'],
    queryFn: () =>
      apiFetch<{ chat: ChatSummary; messages: ChatMessageRow[] }>(`/api/chats/${chatId}`),
    enabled: Boolean(chatId),
  });
}
