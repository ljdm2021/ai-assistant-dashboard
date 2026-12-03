import OpenAI from 'openai';
import { serverEnv } from '@/lib/env';

/**
 * OpenAI 兼容客户端工厂（DeepSeek/Qwen 等兼容网关均可通过 BASE_URL 切换）。
 * 未配置 API Key 时返回 null，由调用方降级处理（聊天页展示配置引导）。
 */
export function getOpenAI(): OpenAI | null {
  if (!serverEnv.OPENAI_API_KEY) return null;
  return new OpenAI({
    apiKey: serverEnv.OPENAI_API_KEY,
    baseURL: serverEnv.OPENAI_BASE_URL,
  });
}

export const aiEnabled = Boolean(serverEnv.OPENAI_API_KEY);
export const AI_MODEL = serverEnv.OPENAI_MODEL;
