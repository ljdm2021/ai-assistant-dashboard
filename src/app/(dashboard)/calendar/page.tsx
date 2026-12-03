'use client';

import { useState } from 'react';
import { addDays, endOfWeek, format, isSameDay, isToday, startOfDay, startOfWeek } from 'date-fns';
import { zhCN } from 'date-fns/locale';
import { Calendar, CheckCircle2, Circle, Link2 } from 'lucide-react';
import { EmptyState, Skeleton } from '@/components/ui/empty-state';
import { Button, Input, selectClassName } from '@/components/ui/primitives';
import { EventDetailDialog } from '@/components/calendar/event-detail-dialog';
import { useCreateEvent, useDeleteEvent, useEvents, type CalendarEvent } from '@/hooks/use-events';
import { useTodos, type Todo } from '@/hooks/use-todos';
import { cn } from '@/lib/cn';

const DAY_LABELS = ['一', '二', '三', '四', '五', '六', '日'];

export default function CalendarPage() {
  const [anchor, setAnchor] = useState(() => new Date());
  const weekStart = startOfWeek(anchor, { weekStartsOn: 1 });
  const weekEnd = endOfWeek(anchor, { weekStartsOn: 1 });

  const {
    data: events,
    isPending,
    error,
  } = useEvents(startOfDay(weekStart).toISOString(), weekEnd.toISOString());
  // 待办标记：复用全局 ['todos'] 缓存，客户端按周过滤（待办量级小，无需区间接口）
  const { data: todos } = useTodos();
  const createEvent = useCreateEvent();
  const deleteEvent = useDeleteEvent();

  const [title, setTitle] = useState('');
  const [startAt, setStartAt] = useState('');
  const [endAt, setEndAt] = useState('');
  /** 新建日程可选关联的待办 id；空串 = 不关联 */
  const [linkedTodoId, setLinkedTodoId] = useState('');
  /** 当前打开详情弹层的日程 id；null 表示弹层关闭 */
  const [detailEventId, setDetailEventId] = useState<string | null>(null);
  const detailEvent = events?.find((ev) => ev.id === detailEventId) ?? null;

  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !startAt || !endAt) return;
    createEvent.mutate(
      {
        title: title.trim(),
        startAt: new Date(startAt).toISOString(),
        endAt: new Date(endAt).toISOString(),
        todoId: linkedTodoId || null,
      },
      {
        onSuccess: () => {
          setTitle('');
          setStartAt('');
          setEndAt('');
          setLinkedTodoId('');
        },
      },
    );
  }

  function eventsOfDay(day: Date): CalendarEvent[] {
    return events?.filter((ev) => isSameDay(new Date(ev.startAt), day)) ?? [];
  }

  /** 截止日期落在该天的待办 */
  function todosOfDay(day: Date): Todo[] {
    return todos?.filter((td) => td.dueDate && isSameDay(new Date(td.dueDate), day)) ?? [];
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 md:p-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">日程</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            {format(weekStart, 'yyyy 年 M 月 d 日', { locale: zhCN })} —{' '}
            {format(weekEnd, 'M 月 d 日', { locale: zhCN })}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => setAnchor(addDays(weekStart, -7))}>
            上一周
          </Button>
          <Button variant="outline" size="sm" onClick={() => setAnchor(new Date())}>
            今天
          </Button>
          <Button variant="outline" size="sm" onClick={() => setAnchor(addDays(weekStart, 7))}>
            下一周
          </Button>
        </div>
      </header>

      {/* 新建日程 */}
      <form onSubmit={handleCreate} className="flex flex-col gap-3 lg:flex-row">
        <Input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="新日程，例如：面试复盘"
          maxLength={200}
          aria-label="日程标题"
          className="flex-1"
        />
        <div className="flex flex-wrap gap-2">
          <input
            type="datetime-local"
            value={startAt}
            onChange={(e) => setStartAt(e.target.value)}
            className={selectClassName}
            aria-label="开始时间"
          />
          <input
            type="datetime-local"
            value={endAt}
            onChange={(e) => setEndAt(e.target.value)}
            className={selectClassName}
            aria-label="结束时间"
          />
          <select
            value={linkedTodoId}
            onChange={(e) => setLinkedTodoId(e.target.value)}
            className={selectClassName}
            aria-label="关联待办"
          >
            <option value="">不关联待办</option>
            {(todos ?? []).map((td) => (
              <option key={td.id} value={td.id}>
                {td.completed ? `${td.title}（已完成）` : td.title}
              </option>
            ))}
          </select>
          <Button
            type="submit"
            disabled={createEvent.isPending || !title.trim() || !startAt || !endAt}
          >
            添加
          </Button>
        </div>
      </form>

      {/* 周视图 */}
      {isPending ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-7" aria-label="加载中">
          {DAY_LABELS.map((d) => (
            <Skeleton key={d} className="h-40 w-full" />
          ))}
        </div>
      ) : error ? (
        <EmptyState icon={Calendar} title="加载失败" description={error.message} />
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-7">
          {days.map((day, i) => {
            const dayEvents = eventsOfDay(day);
            const dayTodos = todosOfDay(day);
            return (
              <section
                key={day.toISOString()}
                aria-label={format(day, 'M 月 d 日 EEEE', { locale: zhCN })}
                className={cn(
                  'border-border bg-card min-h-32 rounded-xl border p-2',
                  isToday(day) && 'border-primary',
                )}
              >
                <header className="mb-2 flex items-baseline justify-between px-1">
                  <span
                    className={cn(
                      'text-sm font-medium',
                      isToday(day) ? 'text-primary' : 'text-foreground',
                    )}
                  >
                    {isToday(day) ? '今天' : DAY_LABELS[i]}
                  </span>
                  <span className="text-muted-foreground text-xs">{format(day, 'M/d')}</span>
                </header>
                <ul className="space-y-1.5">
                  {dayEvents.map((ev) => (
                    <li
                      key={ev.id}
                      className="group bg-accent rounded-lg px-2 py-1.5 text-xs"
                      title={ev.title}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <button
                          type="button"
                          onClick={() => setDetailEventId(ev.id)}
                          className="text-accent-foreground truncate rounded text-left font-medium hover:underline"
                          aria-label={`查看「${ev.title}」详情`}
                        >
                          {ev.title}
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteEvent.mutate(ev.id)}
                          aria-label={`删除日程「${ev.title}」`}
                          className="text-muted-foreground shrink-0 opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
                        >
                          ✕
                        </button>
                      </div>
                      <p className="text-muted-foreground mt-0.5">
                        {format(new Date(ev.startAt), 'HH:mm')} –{' '}
                        {format(new Date(ev.endAt), 'HH:mm')}
                      </p>
                      {ev.todoTitle && (
                        <p
                          className="text-muted-foreground mt-1 flex items-center gap-1"
                          title={`为待办「${ev.todoTitle}」安排的时段`}
                        >
                          <Link2 className="size-3 shrink-0" aria-hidden />
                          <span className="truncate">待办：{ev.todoTitle}</span>
                        </p>
                      )}
                    </li>
                  ))}
                </ul>

                {/* 截止到该天的待办标记：虚线边框区别于实底色日程 */}
                {dayTodos.length > 0 && (
                  <ul
                    className="mt-1.5 space-y-1.5"
                    aria-label={`${format(day, 'M月d日')}到期的待办`}
                  >
                    {dayTodos.map((td) => (
                      <li
                        key={td.id}
                        title={`待办截止：${td.title}`}
                        className="bg-muted/50 border-border flex items-center gap-1.5 rounded-lg border border-dashed px-2 py-1.5 text-xs"
                      >
                        {td.completed ? (
                          <CheckCircle2 className="text-primary size-3.5 shrink-0" aria-hidden />
                        ) : (
                          <Circle className="text-muted-foreground size-3.5 shrink-0" aria-hidden />
                        )}
                        <span
                          className={cn(
                            'truncate',
                            td.completed && 'text-muted-foreground line-through',
                          )}
                        >
                          {td.title}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      )}

      {/* 日程详情编辑弹层：关闭即卸载（下次打开重置表单） */}
      {detailEvent && (
        <EventDetailDialog event={detailEvent} onClose={() => setDetailEventId(null)} />
      )}
    </div>
  );
}
