import { randomUUID } from 'node:crypto';
import { and, asc, desc, eq, gte } from 'drizzle-orm';
import { format } from 'date-fns';
import type {
  ChatCompletionMessageFunctionToolCall,
  ChatCompletionMessageParam,
} from 'openai/resources/chat/completions';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/db';
import { chats, events, messages, todos } from '@/db/schema';
import { AI_MODEL, aiEnabled, getOpenAI } from '@/lib/ai/openai';
import { executeTool, toolDefinitions } from '@/lib/ai/tools';
import { ApiError, handleApiError, requireUserId } from '@/lib/api-utils';

/**
 * 聊天 API：SSE 流式管道 + Function Calling 循环。
 * 事件协议（data: {...}\n\n）：
 *   {type:'chat', chatId}     会话 id（首条即发，客户端持久化）
 *   {type:'delta', content}   增量文本
 *   {type:'tool', name, args, ok}  工具执行完成
 *   {type:'done', title}      结束（含可能自动生成的标题）
 *   {type:'error', message}   出错（流中断/模型异常）
 */
const bodySchema = z.object({
  chatId: z.string().uuid().optional(),
  message: z.string().trim().min(1, '消息不能为空').max(4000, '消息最长 4000 字'),
});

/**
 * Vercel Serverless 函数默认 10s 超时，SSE 流式回复（多轮工具调用）会超——
 * 显式声明上限；Vercel Hobby 最长 60s，Pro 可放宽至 300
 */
export const maxDuration = 60;

/** Function Calling 最大轮数，防模型死循环 */
const MAX_TOOL_ROUNDS = 5;

/** 语境感知：把用户当前待办与近期日程注入系统提示 */
async function buildSystemPrompt(userId: string): Promise<string> {
  const now = new Date();
  const [pendingTodos, upcomingEvents] = await Promise.all([
    db
      .select({ title: todos.title, priority: todos.priority, dueDate: todos.dueDate })
      .from(todos)
      .where(and(eq(todos.userId, userId), eq(todos.completed, false)))
      .orderBy(desc(todos.priority))
      .limit(10),
    db
      .select({ title: events.title, startAt: events.startAt })
      .from(events)
      .where(and(eq(events.userId, userId), gte(events.startAt, now)))
      .orderBy(asc(events.startAt))
      .limit(20),
  ]);

  const todoLines = pendingTodos
    .map(
      (t) =>
        `- [${t.priority}] ${t.title}${t.dueDate ? `（截止 ${format(t.dueDate, 'yyyy-MM-dd')}）` : ''}`,
    )
    .join('\n');
  const eventLines = upcomingEvents
    .map((e) => `- ${format(e.startAt, 'MM-dd HH:mm')} ${e.title}`)
    .join('\n');

  return [
    '你是用户的个人 AI 助理，运行在待办/日程管理仪表盘中。回答使用中文，简洁准确。',
    `今天是 ${format(now, 'yyyy-MM-dd EEEE')}。`,
    '你可以调用工具直接操作用户数据：创建待办用 create_todo，查询日程用 list_events，总结本周用 summarize_week。',
    '调用工具后，用一句话向用户确认结果。',
    '以下是用户当前上下文（仅供感知，不要罗列除非用户询问）：',
    pendingTodos.length ? `待完成待办：\n${todoLines}` : '当前没有待完成待办。',
    upcomingEvents.length ? `未来日程：\n${eventLines}` : '近期没有日程。',
  ].join('\n');
}

/** 廉价模型调用生成会话标题；失败回退到截断 */
async function generateTitle(openai: NonNullable<ReturnType<typeof getOpenAI>>, message: string) {
  try {
    const res = await openai.chat.completions.create({
      model: AI_MODEL,
      messages: [
        {
          role: 'system',
          content:
            '为用户消息生成不超过 12 个字的中文对话标题，只输出标题文本，不要引号、句号或任何解释。',
        },
        { role: 'user', content: message.slice(0, 500) },
      ],
      max_tokens: 24,
      temperature: 0.3,
    });
    return res.choices[0]?.message?.content?.trim() || null;
  } catch {
    return null;
  }
}

export async function POST(req: Request) {
  try {
    if (!aiEnabled) {
      return NextResponse.json(
        { code: 503, message: '未配置 OPENAI_API_KEY，无法使用 AI 对话' },
        { status: 503 },
      );
    }
    const userId = await requireUserId();
    const { chatId, message } = bodySchema.parse(await req.json());
    const openai = getOpenAI()!;

    // 定位或创建会话
    let chat = chatId
      ? (
          await db
            .select()
            .from(chats)
            .where(and(eq(chats.id, chatId), eq(chats.userId, userId)))
            .limit(1)
        )[0]
      : undefined;
    if (!chat) {
      const [created] = await db
        .insert(chats)
        .values({ id: randomUUID(), userId, title: '新会话' })
        .returning();
      if (!created) throw new ApiError(500, '会话创建失败');
      chat = created;
    }

    // 历史持久化：取最近 20 条作为上下文，再存用户新消息
    const history = await db
      .select({ role: messages.role, content: messages.content })
      .from(messages)
      .where(eq(messages.chatId, chat.id))
      .orderBy(desc(messages.createdAt))
      .limit(20);

    await db
      .insert(messages)
      .values({ id: randomUUID(), chatId: chat.id, role: 'user', content: message });

    const convo: ChatCompletionMessageParam[] = [
      { role: 'system', content: await buildSystemPrompt(userId) },
      ...history
        .reverse()
        .filter((m) => m.role !== 'tool')
        .map((m) => ({ role: m.role as 'user' | 'assistant' | 'system', content: m.content })),
      { role: 'user', content: message },
    ];

    const encoder = new TextEncoder();
    const currentChat = chat;

    const stream = new ReadableStream({
      async start(controller) {
        const send = (data: unknown) => {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
        };

        let assistantContent = '';
        try {
          send({ type: 'chat', chatId: currentChat.id });

          for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
            const completion = await openai.chat.completions.create({
              model: AI_MODEL,
              messages: convo,
              tools: toolDefinitions,
              stream: true,
            });

            // 累积本轮流式输出与工具调用分片（arguments 按 index 分段传输）
            let finishReason = '';
            const toolCalls: ChatCompletionMessageFunctionToolCall[] = [];
            for await (const chunk of completion) {
              const choice = chunk.choices[0];
              const delta = choice?.delta;
              if (delta?.content) {
                assistantContent += delta.content;
                send({ type: 'delta', content: delta.content });
              }
              if (delta?.tool_calls) {
                for (const tc of delta.tool_calls) {
                  const existing = toolCalls[tc.index];
                  if (!existing) {
                    toolCalls[tc.index] = {
                      id: tc.id ?? '',
                      type: 'function',
                      function: {
                        name: tc.function?.name ?? '',
                        arguments: tc.function?.arguments ?? '',
                      },
                    };
                  } else {
                    if (tc.id) existing.id = tc.id;
                    if (tc.function?.name) existing.function.name += tc.function.name;
                    if (tc.function?.arguments)
                      existing.function.arguments += tc.function.arguments;
                  }
                }
              }
              if (choice?.finish_reason) finishReason = choice.finish_reason;
            }

            if (finishReason !== 'tool_calls' || toolCalls.length === 0) break;

            // 工具轮：执行真实 DB 操作，结果作为 tool 消息回填
            const validCalls = toolCalls.filter((tc): tc is ChatCompletionMessageFunctionToolCall =>
              Boolean(tc?.id),
            );
            convo.push({
              role: 'assistant',
              content: assistantContent || null,
              tool_calls: validCalls,
            });

            for (const tc of validCalls) {
              let args: Record<string, unknown> = {};
              try {
                args = tc.function.arguments
                  ? (JSON.parse(tc.function.arguments) as Record<string, unknown>)
                  : {};
              } catch {
                args = {};
              }
              const result = await executeTool(tc.function.name, args, userId);
              send({ type: 'tool', name: tc.function.name, args, ok: result.ok });
              await db.insert(messages).values({
                id: randomUUID(),
                chatId: currentChat.id,
                role: 'tool',
                content: JSON.stringify({ name: tc.function.name, args, result }),
              });
              convo.push({
                role: 'tool',
                tool_call_id: tc.id,
                content: JSON.stringify(result),
              });
            }
            assistantContent = '';
          }

          // 持久化助手最终回复 + 更新会话时间
          await db.insert(messages).values({
            id: randomUUID(),
            chatId: currentChat.id,
            role: 'assistant',
            content: assistantContent,
          });
          await db.update(chats).set({ updatedAt: new Date() }).where(eq(chats.id, currentChat.id));

          // 首轮对话后自动生成标题（廉价调用 + 失败回退截断）
          let title = currentChat.title;
          if (title === '新会话') {
            title = (await generateTitle(openai, message)) ?? message.slice(0, 12);
            await db.update(chats).set({ title }).where(eq(chats.id, currentChat.id));
          }

          send({ type: 'done', title });
        } catch (err) {
          console.error('[chat] stream error:', err);
          // 半截内容标记中断，前端展示"生成中断 + 重试"
          send({ type: 'error', message: err instanceof Error ? err.message : 'AI 服务异常' });
        } finally {
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
