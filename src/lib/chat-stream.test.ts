import { afterEach, describe, expect, it, vi } from 'vitest';
import { streamChat } from './chat-stream';

/**
 * streamChat 直接测真实实现：fetch 用 vi.stubGlobal 替换，
 * 返回由 ReadableStream 构造的 SSE 响应，可精确控制"网络分片"切法。
 */

/** 把任意字符串序列包装成分块到达的 SSE Response */
function sseResponse(chunks: string[], init?: { status?: number }) {
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
      controller.close();
    },
  });
  return new Response(stream, { status: init?.status ?? 200 });
}

const frame = (data: object) => `data: ${JSON.stringify(data)}\n\n`;

function stubFetch(response: Response | { ok: boolean; status: number; body: null }) {
  const fetchMock = vi.fn(async () => response as unknown as Response);
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('streamChat', () => {
  it('按事件协议分发：chat → delta×n → tool → done', async () => {
    stubFetch(
      sseResponse([
        [
          frame({ type: 'chat', chatId: 'c1' }),
          frame({ type: 'delta', content: '你' }),
          frame({ type: 'delta', content: '好' }),
          frame({ type: 'tool', name: 'create_todo', args: { title: '周报' }, ok: true }),
          frame({ type: 'done', title: '测试会话' }),
        ].join(''),
      ]),
    );

    const events: string[] = [];
    await streamChat({ message: 'hi' }, new AbortController().signal, {
      onChatId: (id) => events.push(`chat:${id}`),
      onDelta: (content) => events.push(`delta:${content}`),
      onTool: (tool) => events.push(`tool:${tool.name}:${tool.ok}`),
      onDone: (title) => events.push(`done:${title}`),
    });

    expect(events).toEqual([
      'chat:c1',
      'delta:你',
      'delta:好',
      'tool:create_todo:true',
      'done:测试会话',
    ]);
  });

  it('帧被网络分片切断时通过 buffer 正确拼接', async () => {
    // 同一帧被从 JSON 中间切开——这是 SSE 客户端最常见的坑
    const fullFrame = frame({ type: 'delta', content: '分片拼接成功' });
    const cut = Math.floor(fullFrame.length / 2);
    stubFetch(
      sseResponse([
        fullFrame.slice(0, cut),
        fullFrame.slice(cut),
        frame({ type: 'done', title: '' }),
      ]),
    );

    const deltas: string[] = [];
    let done = false;
    await streamChat({ message: 'hi' }, new AbortController().signal, {
      onDelta: (c) => deltas.push(c),
      onDone: () => {
        done = true;
      },
    });
    expect(deltas).toEqual(['分片拼接成功']);
    expect(done).toBe(true);
  });

  it('收到 error 事件后终止且不再触发 done', async () => {
    stubFetch(
      sseResponse([
        frame({ type: 'delta', content: '半截' }),
        frame({ type: 'error', message: '模型超时' }),
      ]),
    );

    const seen: string[] = [];
    let doneFired = false;
    await streamChat({ message: 'hi' }, new AbortController().signal, {
      onDelta: (c) => seen.push(c),
      onError: (msg) => seen.push(msg),
      onDone: () => {
        doneFired = true;
      },
    });
    expect(seen).toEqual(['半截', '模型超时']);
    expect(doneFired).toBe(false);
  });

  it('单帧 JSON 损坏被跳过，不影响后续帧', async () => {
    stubFetch(
      sseResponse([
        'data: {broken json\n\n',
        frame({ type: 'delta', content: 'ok' }),
        frame({ type: 'done', title: '' }),
      ]),
    );

    const deltas: string[] = [];
    await streamChat({ message: 'hi' }, new AbortController().signal, {
      onDelta: (c) => deltas.push(c),
    });
    expect(deltas).toEqual(['ok']);
  });

  it('非 2xx 响应抛出服务端 message', async () => {
    stubFetch(
      new Response(JSON.stringify({ code: 503, message: '未配置 OPENAI_API_KEY' }), {
        status: 503,
      }),
    );
    await expect(streamChat({ message: 'hi' }, new AbortController().signal, {})).rejects.toThrow(
      '未配置 OPENAI_API_KEY',
    );
  });

  it('非 2xx 且响应体不可解析时回退到状态码信息', async () => {
    stubFetch(new Response('', { status: 500 }));
    await expect(streamChat({ message: 'hi' }, new AbortController().signal, {})).rejects.toThrow(
      '请求失败 (500)',
    );
  });

  it('响应缺少流 body 时抛错', async () => {
    stubFetch({ ok: true, status: 200, body: null });
    await expect(streamChat({ message: 'hi' }, new AbortController().signal, {})).rejects.toThrow(
      '响应不包含流数据',
    );
  });

  it('请求头与请求体按协议发送', async () => {
    const fetchMock = stubFetch(sseResponse([frame({ type: 'done', title: '' })]));
    await streamChat({ chatId: 'c9', message: '内容' }, new AbortController().signal, {});
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/chat',
      expect.objectContaining({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    const body = JSON.parse(
      ((fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1]?.body ?? '') as string,
    ) as { chatId?: string; message: string };
    expect(body).toEqual({ chatId: 'c9', message: '内容' });
  });
});
