/**
 * 统一 fetch 封装：JSON 序列化、错误解析、非 2xx 抛 ApiClientError。
 * 统一错误格式与后端 handleApiError 的 { code, message } 对应。
 */

export class ApiClientError extends Error {
  constructor(
    public readonly code: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApiClientError';
  }
}

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...init?.headers },
  });

  // 204 无响应体
  if (res.status === 204) return undefined as T;

  const data: unknown = await res.json().catch(() => null);

  if (!res.ok) {
    const message =
      (data !== null &&
      typeof data === 'object' &&
      'message' in data &&
      typeof data.message === 'string'
        ? data.message
        : undefined) ?? `请求失败 (${res.status})`;
    throw new ApiClientError(res.status, message);
  }

  return data as T;
}
