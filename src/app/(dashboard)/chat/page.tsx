import { MessageSquare } from 'lucide-react';
import { PagePlaceholder } from '@/components/layout/page-placeholder';

export const metadata = { title: 'AI 对话' };

export default function ChatPage() {
  return (
    <PagePlaceholder
      title="AI 对话"
      description="SSE 流式响应、多会话管理与 Function Calling 将在阶段三实现"
      icon={MessageSquare}
      phase="阶段三接入"
    />
  );
}
