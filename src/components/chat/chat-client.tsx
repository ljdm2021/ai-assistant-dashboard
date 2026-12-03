'use client';

import { useVirtualizer } from '@tanstack/react-virtual';
import { useEffect, useRef, useState } from 'react';
import { Bot, MessageSquarePlus, Send, Square, Trash2 } from 'lucide-react';
import { ChatMessage, type ToolEvent } from '@/components/chat/chat-message';
import { EmptyState } from '@/components/ui/empty-state';
import { Button, Textarea, selectClassName } from '@/components/ui/primitives';
import { useChatMessages, useChats, useDeleteChat } from '@/hooks/use-chats';
import { streamChat } from '@/lib/chat-stream';
import { cn } from '@/lib/cn';

interface DisplayMessage {
  role: 'user' | 'assistant';
  content: string;
  /** 历史消息的 DB id，作虚拟列表稳定 key */
  id?: string;
  tools?: ToolEvent[];
  streaming?: boolean;
  /** 中断标记：展示重试入口 */
  interrupted?: boolean;
}

/**
 * 聊天客户端主体：
 * - 服务端已确认 aiEnabled 才渲染（密钥不进客户端包）
 * - 流式消息保存在本地 state，历史消息经 TanStack Query 加载，切换会话即合并展示
 */
export function ChatClient() {
  const { data: chats } = useChats();
  const deleteChat = useDeleteChat();

  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const { data: chatData, refetch: refetchMessages } = useChatMessages(activeChatId);

  const [display, setDisplay] = useState<DisplayMessage[]>([]);
  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const historyMessages = chatData?.messages ?? [];

  const messages: DisplayMessage[] = [
    ...historyMessages.map((m) => ({ role: m.role, content: m.content, id: m.id })),
    ...display,
  ];

  /**
   * 长对话虚拟化（阶段四 4.3）：
   * AI 长对话的 Markdown 节点可达数千，全量渲染会卡顿。
   * TanStack Virtual 只渲染可视区 ± overscan 行；
   * 每行经 measureElement 动态测量真实高度（Markdown 高度不可预估），
   * estimateSize 仅给初始估算，ResizeObserver 会在流式内容增长时自动修正。
   */
  const virtualizer = useVirtualizer({
    count: messages.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: (i) => 120 + Math.min(messages[i]?.content.length ?? 0, 2000) / 20,
    overscan: 6,
    getItemKey: (i) => {
      const m = messages[i];
      return m?.id ? `h-${m.id}` : `d-${i}`;
    },
  });

  // 自动滚动到底部（消息条数或流式内容变化时）
  const lastContent = display[display.length - 1]?.content;
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [display.length, lastContent]);

  async function handleSend() {
    const message = input.trim();
    if (!message || isStreaming) return;
    setInput('');

    const controller = new AbortController();
    abortRef.current = controller;
    setIsStreaming(true);

    setDisplay((prev) => [
      ...prev,
      { role: 'user', content: message },
      { role: 'assistant', content: '', tools: [], streaming: true, interrupted: false },
    ]);

    // 助手占位始终是本地消息的最后一条
    const updateAssistant = (fn: (m: DisplayMessage) => DisplayMessage) => {
      setDisplay((prev) => {
        const next = [...prev];
        const idx = next.length - 1;
        if (next[idx]?.role === 'assistant') next[idx] = fn(next[idx]);
        return next;
      });
    };

    try {
      await streamChat({ chatId: activeChatId ?? undefined, message }, controller.signal, {
        onChatId: (id) => {
          if (!activeChatId) setActiveChatId(id);
        },
        onDelta: (content) => updateAssistant((m) => ({ ...m, content: m.content + content })),
        onTool: (tool) => updateAssistant((m) => ({ ...m, tools: [...(m.tools ?? []), tool] })),
        onDone: () => {
          updateAssistant((m) => ({ ...m, streaming: false }));
          // 标题可能已自动生成，刷新会话消息；
          // 历史里已含刚落库的两侧消息，刷新完成后再清本地流式副本，避免同一条消息渲染两次。
          // 注意不能在收到 chatId 时清 display——那是流进行中的服务端事件，会误删正在打字的消息
          void refetchMessages().then(() => setDisplay([]));
        },
        onError: () => {
          updateAssistant((m) => ({ ...m, streaming: false, interrupted: true }));
        },
      });
    } catch {
      // 主动停止（AbortError）与网络中断同样标记"生成中断"
      updateAssistant((m) => ({ ...m, streaming: false, interrupted: true }));
    } finally {
      setIsStreaming(false);
      abortRef.current = null;
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void handleSend();
    }
  }

  return (
    <div className="flex h-[calc(100dvh-8.5rem)] flex-col md:h-[calc(100dvh-3.5rem)]">
      {/* 会话工具栏 */}
      <div className="border-border flex items-center gap-2 border-b px-4 py-2">
        <select
          value={activeChatId ?? ''}
          onChange={(e) => {
            setActiveChatId(e.target.value || null);
            setDisplay([]); // 用户主动切换会话：本地流式副本不属于新会话，丢弃
          }}
          className={cn(selectClassName, 'min-w-0 flex-1')}
          aria-label="选择会话"
        >
          <option value="">新对话</option>
          {chats?.map((c) => (
            <option key={c.id} value={c.id}>
              {c.title}
            </option>
          ))}
        </select>
        <Button
          variant="outline"
          size="icon"
          title="新建会话"
          aria-label="新建会话"
          onClick={() => {
            setActiveChatId(null);
            setDisplay([]);
          }}
        >
          <MessageSquarePlus className="size-4" aria-hidden />
        </Button>
        {activeChatId && (
          <Button
            variant="outline"
            size="icon"
            title="删除当前会话"
            aria-label="删除当前会话"
            onClick={() => {
              deleteChat.mutate(activeChatId);
              setActiveChatId(null);
              setDisplay([]);
            }}
            className="text-destructive"
          >
            <Trash2 className="size-4" aria-hidden />
          </Button>
        )}
      </div>

      {/* 消息区（虚拟化滚动容器） */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-4">
        {messages.length === 0 ? (
          <div className="flex h-full items-center justify-center">
            <EmptyState
              icon={Bot}
              title="开始与 AI 对话"
              description="AI 能读取你的待办与日程上下文，直接帮你创建待办、查询日程、总结本周"
            />
          </div>
        ) : (
          <>
            {/* 总高占位层：绝对定位行偏移通过 transform 实现，撑起真实滚动高度 */}
            <div style={{ height: virtualizer.getTotalSize(), position: 'relative' }}>
              {virtualizer.getVirtualItems().map((vi) => {
                const m = messages[vi.index];
                if (!m) return null;
                return (
                  <div
                    key={vi.key}
                    data-index={vi.index}
                    ref={virtualizer.measureElement}
                    style={{
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      width: '100%',
                      transform: `translateY(${vi.start}px)`,
                    }}
                  >
                    <div className="pb-4">
                      <ChatMessage
                        role={m.role}
                        content={m.content}
                        tools={m.tools}
                        streaming={m.streaming}
                      />
                      {m.interrupted && (
                        <button
                          type="button"
                          onClick={() => {
                            const lastUser = [...messages].reverse().find((x) => x.role === 'user');
                            if (lastUser) setInput(lastUser.content);
                          }}
                          className="text-muted-foreground mt-1 text-xs underline"
                        >
                          生成中断，点击重填消息
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            <div ref={bottomRef} />
          </>
        )}
      </div>

      {/* 输入区 */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleSend();
        }}
        className="border-border flex items-end gap-2 border-t p-3"
      >
        <Textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          rows={2}
          maxLength={4000}
          placeholder="输入消息，Enter 发送，Shift+Enter 换行"
          aria-label="消息输入框"
          className="resize-none"
        />
        {isStreaming ? (
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="停止生成"
            onClick={() => abortRef.current?.abort()}
          >
            <Square className="size-4" aria-hidden />
          </Button>
        ) : (
          <Button type="submit" size="icon" aria-label="发送" disabled={!input.trim()}>
            <Send className="size-4" aria-hidden />
          </Button>
        )}
      </form>
    </div>
  );
}
