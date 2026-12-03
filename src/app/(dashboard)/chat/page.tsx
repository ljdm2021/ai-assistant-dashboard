import { Bot } from 'lucide-react';
import type { Metadata } from 'next';
import { ChatClient } from '@/components/chat/chat-client';
import { EmptyState } from '@/components/ui/empty-state';
import { aiEnabled } from '@/lib/ai/openai';
import { serverEnv } from '@/lib/env';

export const metadata: Metadata = { title: 'AI 对话' };

// aiEnabled 依赖运行时 env，构建期预渲染会把"启用/降级"二选一烘焙进静态 HTML
// （E2E/部署环境与构建环境变量不一致时直接出错），故强制按请求动态渲染
export const dynamic = 'force-dynamic';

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
