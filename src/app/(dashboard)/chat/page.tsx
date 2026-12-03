import { Bot } from 'lucide-react';
import type { Metadata } from 'next';
import { ChatClient } from '@/components/chat/chat-client';
import { EmptyState } from '@/components/ui/empty-state';
import { aiEnabled } from '@/lib/ai/openai';
import { serverEnv } from '@/lib/env';

export const metadata: Metadata = { title: 'AI 对话' };

/**
 * 聊天页（服务端组件）：在这里判定 AI 是否启用并向下传开关，
 * 确保密钥相关的 env 判断不进入客户端 bundle。
 */
export default function ChatPage() {
  if (!aiEnabled) {
    return (
      <div className="mx-auto max-w-2xl p-4 md:p-6">
        <EmptyState
          icon={Bot}
          title="AI 对话未启用"
          description={`在 .env 中配置 OPENAI_API_KEY（支持 DeepSeek/Qwen 等 OpenAI 兼容网关，当前模型默认 ${serverEnv.OPENAI_MODEL}）即可开启流式对话与 Function Calling`}
        />
      </div>
    );
  }
  return <ChatClient />;
}
