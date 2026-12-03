import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiClientError, apiFetch } from './api-client';

afterEach(() => {
  vi.unstubAllGlobals();
});

function stubFetch(payload: unknown, status = 200) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(JSON.stringify(payload), { status })),
  );
}

describe('apiFetch', () => {
  it('默认带 JSON Content-Type 且保留调用方自定义头', async () => {
    const fetchMock = vi.fn(async (..._args: Parameters<typeof fetch>) => new Response('null'));
    vi.stubGlobal('fetch', fetchMock);

    await apiFetch('/api/x', { method: 'POST', headers: { Authorization: 'Bearer t' } });
    const init = (fetchMock.mock.calls[0]?.[1] ?? {}) as RequestInit;
    expect(init.method).toBe('POST');
    expect(init.headers).toEqual({
      'Content-Type': 'application/json',
      Authorization: 'Bearer t',
    });
  });

  it('返回解析后的 JSON 数据', async () => {
    stubFetch([{ id: '1' }]);
    await expect(apiFetch<{ id: string }[]>('/api/todos')).resolves.toEqual([{ id: '1' }]);
  });

  it('204 返回 undefined（删除类接口无响应体）', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(null, { status: 204 })),
    );
    await expect(apiFetch<void>('/api/todos/1', { method: 'DELETE' })).resolves.toBeUndefined();
  });

  it('非 2xx 抛 ApiClientError 并携带服务端 message 与状态码', async () => {
    stubFetch({ code: 401, message: '请先登录' }, 401);
    const err = await apiFetch('/api/todos').catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiClientError);
    expect(err).toMatchObject({ code: 401, message: '请先登录' });
  });

  it('非 2xx 且响应体不可解析时回退到状态码信息', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('<html>gateway error</html>', { status: 502 })),
    );
    const err = await apiFetch('/api/todos').catch((e: unknown) => e);
    expect(err).toMatchObject({ code: 502, message: '请求失败 (502)' });
  });
});
