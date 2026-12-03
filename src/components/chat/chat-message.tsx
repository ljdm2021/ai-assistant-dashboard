'use client';

import { CheckCircle2, Wrench, XCircle } from 'lucide-react';
import { Markdown } from '@/components/chat/markdown';
import { cn } from '@/lib/cn';

export interface ToolEvent {
  name: string;
  args: Record<string, unknown>;
  ok: boolean;
}

const TOOL_LABELS: Record<string, string> = {
  create_todo: '创建待办',
  list_events: '查询日程',
  summarize_week: '总结本周',
};

interface ChatMessageProps {
  role: 'user' | 'assistant';
  content: string;
  tools?: ToolEvent[];
  /** 流式中的最后一条消息：尾部渲染打字光标 */
  streaming?: boolean;
}

export function ChatMessage({ role, content, tools, streaming }: ChatMessageProps) {
  if (role === 'user') {
    return (
      <div className="flex justify-end">
        <div className="bg-primary text-primary-foreground max-w-[85%] rounded-2xl rounded-br-md px-4 py-2.5 text-sm whitespace-pre-wrap">
          {content}
        </div>
      </div>
    );
  }

  return (
    <div className="flex justify-start">
      <div className="w-full max-w-full space-y-2">
        {/* 工具执行卡片：把 AI 操作用户数据的过程可视化 */}
        {tools?.map((tool, i) => (
          <div
            key={i}
            className="border-border bg-muted/50 text-muted-foreground flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs"
          >
            {tool.ok ? (
              <CheckCircle2 className="size-3.5 shrink-0 text-green-500" aria-hidden />
            ) : (
              <XCircle className="text-destructive size-3.5 shrink-0" aria-hidden />
            )}
            <span className="text-foreground shrink-0 font-medium">
              {TOOL_LABELS[tool.name] ?? <Wrench className="inline size-3" aria-hidden />}
            </span>
            <span className="truncate">
              {tool.name === 'create_todo' && typeof tool.args.title === 'string'
                ? tool.args.title
                : tool.name === 'list_events' && tool.args.start && tool.args.end
                  ? `${String(tool.args.start).slice(0, 10)} ~ ${String(tool.args.end).slice(0, 10)}`
                  : tool.name}
              {tool.ok ? '' : '（失败）'}
            </span>
          </div>
        ))}

        <div
          className={cn(
            'border-border bg-card max-w-[95%] rounded-2xl rounded-bl-md border px-4 py-2.5',
          )}
        >
          {content ? (
            <Markdown content={content} />
          ) : (
            streaming && <span className="text-muted-foreground text-sm">思考中…</span>
          )}
          {streaming && content && (
            <span
              className="bg-primary ml-0.5 inline-block h-4 w-2 animate-pulse align-text-bottom"
              aria-hidden
            />
          )}
        </div>
      </div>
    </div>
  );
}
