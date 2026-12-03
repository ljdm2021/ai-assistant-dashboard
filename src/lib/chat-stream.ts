/**
 * SSE 流式客户端：fetch + ReadableStream reader 手动解析。
 * 不用 EventSource：POST 请求 + 自定义事件协议，EventSource 只支持 GET。
 */

export interface ChatStreamEvents {
  /** 收到会话 id（首条即发） */
  onChatId?: (chatId: string) => void;
  /** 收到增量文本 */
  onDelta?: (content: string) => void;
  /** 工具执行完成 */
  onTool?: (event: { name: string; args: Record<string, unknown>; ok: boolean }) => void;
  /** 正常结束 */
  onDone?: (title: string) => void;
  /** 流中错误（半截消息标记） */
  onError?: (message: string) => void;
}

export async function streamChat(
  body: { chatId?: string; message: string },
  signal: AbortSignal,
  handlers: ChatStreamEvents,
): Promise<void> {
  const res = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  });

  if (!res.ok) {
    const data: unknown = await res.json().catch(() => null);
    const message =
      data !== null &&
      typeof data === 'object' &&
      'message' in data &&
      typeof data.message === 'string'
        ? data.message
        : `请求失败 (${res.status})`;
    throw new Error(message);
  }
  if (!res.body) throw new Error('响应不包含流数据');

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  // SSE 帧以 \n\n 分隔；网络分片可能拆帧，用 buffer 缓存半帧
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const frames = buffer.split('\n\n');
    buffer = frames.pop() ?? '';
    for (const frame of frames) {
      const line = frame.trim();
      if (!line.startsWith('data: ')) continue;
      try {
        const event = JSON.parse(line.slice(6)) as {
          type: string;
          chatId?: string;
          content?: string;
          name?: string;
          args?: Record<string, unknown>;
          ok?: boolean;
          title?: string;
          message?: string;
        };
        switch (event.type) {
          case 'chat':
            if (event.chatId) handlers.onChatId?.(event.chatId);
            break;
          case 'delta':
            if (event.content) handlers.onDelta?.(event.content);
            break;
          case 'tool':
            handlers.onTool?.({
              name: event.name ?? '',
              args: event.args ?? {},
              ok: event.ok ?? false,
            });
            break;
          case 'done':
            handlers.onDone?.(event.title ?? '');
            return;
          case 'error':
            handlers.onError?.(event.message ?? 'AI 服务异常');
            return;
        }
      } catch {
        // 单帧 JSON 解析失败不影响后续帧
      }
    }
  }
}
